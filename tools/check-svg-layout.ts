import { spawn as spawnChild } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import os from "node:os";
import path from "node:path";

import { parseSvgLayoutAudit, type SvgLayoutAudit } from "./svg-layout-audit.ts";
import { readBytes, sleep, terminateProcessTree } from "./runtime-io.ts";

const root = path.resolve(import.meta.dirname, "..");
const figuresDirectory = path.join(root, "source", "figures");
const figureNames = fs.readdirSync(figuresDirectory)
  .filter(name => name.endsWith(".svg"))
  .sort();

if (figureNames.length === 0) throw new Error("No SVG figures found");

function browserCandidates() {
  return [
    process.env.CHROME_PATH,
    process.env.EDGE_PATH,
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].filter((candidate): candidate is string => Boolean(candidate));
}

const browser = browserCandidates().find(candidate => fs.existsSync(candidate));
if (!browser) {
  throw new Error("Chromium or Edge was not found. Set CHROME_PATH or EDGE_PATH to run the visual SVG audit.");
}

const auditNonce = randomBytes(18).toString("base64");
const auditHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Academic SVG layout audit</title>
  <style>
    html{color-scheme:light}
    body{margin:0;background:#fff;font-family:system-ui,sans-serif}
    #stage{display:grid;grid-template-columns:repeat(3,480px);gap:24px;align-items:start}
    .figure{width:480px}
    .figure iframe{display:block;width:480px;height:auto;border:0}
    #result{white-space:pre-wrap}
  </style>
</head>
<body>
<main id="stage" aria-label="Rendered academic SVG figures"></main>
<pre id="result">pending</pre>
<script nonce="${auditNonce}">
function rootBox(svg) {
  const viewBox = svg.viewBox.baseVal;
  return { x: viewBox.x, y: viewBox.y, width: viewBox.width, height: viewBox.height };
}

function rootSpaceBox(element, svg) {
  const box = element.getBBox();
  const rootInverse = svg.getScreenCTM()?.inverse();
  const elementMatrix = element.getScreenCTM();
  if (!rootInverse || !elementMatrix) return null;
  const matrix = rootInverse.multiply(elementMatrix);
  const points = [
    new DOMPoint(box.x, box.y).matrixTransform(matrix),
    new DOMPoint(box.x + box.width, box.y).matrixTransform(matrix),
    new DOMPoint(box.x, box.y + box.height).matrixTransform(matrix),
    new DOMPoint(box.x + box.width, box.y + box.height).matrixTransform(matrix),
  ];
  const xs = points.map(point => point.x);
  const ys = points.map(point => point.y);
  return {
    x: Math.min(...xs),
    y: Math.min(...ys),
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  };
}

function intersectionArea(left, right) {
  const width = Math.min(left.x + left.width, right.x + right.width) - Math.max(left.x, right.x);
  const height = Math.min(left.y + left.height, right.y + right.height) - Math.max(left.y, right.y);
  return width > 0 && height > 0 ? width * height : 0;
}

function contains(outer, inner, tolerance = 1.5) {
  return inner.x >= outer.x - tolerance
    && inner.y >= outer.y - tolerance
    && inner.x + inner.width <= outer.x + outer.width + tolerance
    && inner.y + inner.height <= outer.y + outer.height + tolerance;
}

function centerInside(outer, inner) {
  const x = inner.x + inner.width / 2;
  const y = inner.y + inner.height / 2;
  return x >= outer.x && x <= outer.x + outer.width && y >= outer.y && y <= outer.y + outer.height;
}

function cleanLabel(value) {
  const compact = value.replace(/\\s+/g, " ").trim();
  return compact.length > 42 ? compact.slice(0, 39) + "..." : compact;
}

function sourceViewBox(source) {
  const match = source.match(/\\bviewBox\\s*=\\s*["']([^"']+)["']/iu);
  const values = match ? match[1].trim().split(/[\\s,]+/u).map(Number) : [];
  if (values.length === 4 && values.every(Number.isFinite) && values[2] > 0 && values[3] > 0) {
    return { x: values[0], y: values[1], width: values[2], height: values[3] };
  }
  return { x: 0, y: 0, width: 1, height: 1 };
}

async function auditFigure(name) {
  const response = await fetch("/source/figures/" + encodeURIComponent(name));
  if (!response.ok) throw new Error(\`Could not load SVG: \${name}\`);
  const payload = await response.json();
  if (typeof payload?.source !== "string") throw new Error(\`Invalid SVG payload: \${name}\`);
  const source = payload.source;
  const redactedSvg = /<script|<foreignObject|\\son\\w+=|(?:href|src)=|@import|<image/iu.test(source);
  if (redactedSvg) {
    return {
      name,
      viewBox: sourceViewBox(source),
      texts: 0,
      rects: 0,
      redactedSvg: true,
      problems: [],
    };
  }

  const host = document.createElement("section");
  host.className = "figure";
  host.dataset.figure = name;
  const frame = document.createElement("iframe");
  frame.title = name;
  frame.sandbox.add("allow-same-origin");
  const frameUrl = URL.createObjectURL(new Blob([source], { type: "image/svg+xml;charset=utf-8" }));
  const loaded = new Promise((resolve, reject) => {
    frame.addEventListener("load", resolve, { once: true });
    frame.addEventListener("error", () => reject(new Error(\`Could not load SVG: \${name}\`)), { once: true });
  });
  frame.src = frameUrl;
  host.appendChild(frame);
  document.getElementById("stage").append(host);
  try {
    await loaded;
  } catch (error) {
    URL.revokeObjectURL(frameUrl);
    throw error;
  }
  const svg = frame.contentDocument?.documentElement;
  if (!svg || svg.localName !== "svg" || !svg.viewBox?.baseVal) {
    URL.revokeObjectURL(frameUrl);
    throw new Error(\`Invalid SVG document: \${name}\`);
  }
  frame.style.width = "480px";
  frame.style.height = \`\${svg.viewBox.baseVal.height}px\`;
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  URL.revokeObjectURL(frameUrl);
  const viewBox = rootBox(svg);
  const problems = [];

  const texts = Array.from(svg.querySelectorAll("text"))
    .map(element => {
      const box = rootSpaceBox(element, svg);
      return box ? { ...box, value: cleanLabel(element.textContent || "") } : null;
    })
    .filter(Boolean);
  const rects = Array.from(svg.querySelectorAll("rect"))
    .map((element, index) => {
      const box = rootSpaceBox(element, svg);
      return box ? { ...box, key: String(index + 1) } : null;
    })
    .filter(Boolean)
    .filter(rect => rect.width > 12 && rect.height > 10)
    .filter(rect => !(rect.x === viewBox.x && rect.y === viewBox.y
      && rect.width === viewBox.width && rect.height === viewBox.height));

  for (const entry of texts) {
    if (
      entry.x < viewBox.x - 1
      || entry.y < viewBox.y - 1
      || entry.x + entry.width > viewBox.x + viewBox.width + 1
      || entry.y + entry.height > viewBox.y + viewBox.height + 1
    ) {
      problems.push(\`text outside viewBox: "\${entry.value}"\`);
    }

    const containers = rects
      .filter(rect => centerInside(rect, entry))
      .sort((left, right) => left.width * left.height - right.width * right.height);
    const container = containers[0];
    if (container && !contains(container, entry)) {
      problems.push(\`text crosses its smallest containing box: "\${entry.value}" (\${entry.x.toFixed(1)},\${entry.y.toFixed(1)},\${entry.width.toFixed(1)}x\${entry.height.toFixed(1)} in \${container.x.toFixed(1)},\${container.y.toFixed(1)},\${container.width.toFixed(1)}x\${container.height.toFixed(1)})\`);
    }
  }

  for (let leftIndex = 0; leftIndex < texts.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < texts.length; rightIndex += 1) {
      const left = texts[leftIndex];
      const right = texts[rightIndex];
      if (!left || !right || !left.value || !right.value) continue;
      if (intersectionArea(left, right) > 4) {
        problems.push(\`text overlap: "\${left.value}" (\${left.x.toFixed(1)},\${left.y.toFixed(1)},\${left.width.toFixed(1)}x\${left.height.toFixed(1)}) / "\${right.value}" (\${right.x.toFixed(1)},\${right.y.toFixed(1)},\${right.width.toFixed(1)}x\${right.height.toFixed(1)})\`);
      }
    }
  }

  return {
    name,
    viewBox,
    texts: texts.length,
    rects: rects.length,
    redactedSvg,
    problems,
  };
}

(async () => {
  try {
    const figureNames = await fetch("/__svg-figures").then(response => response.json());
    const figures = await Promise.all(figureNames.map(name => auditFigure(name)));
    await Promise.race([
      document.fonts.ready,
      new Promise(resolve => setTimeout(resolve, 5000)),
    ]);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const problems = figures.flatMap(figure => figure.problems.map(problem => figure.name + ": " + problem));
    const result = {
      checked: figures.length,
      problems,
      figures,
    };
    document.getElementById("result").textContent = JSON.stringify(result);
    await fetch("/__svg-audit-result", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(result),
    });
  } catch (error) {
    const result = {
      checked: 0,
      problems: [error instanceof Error ? error.message : String(error)],
      figures: [],
    };
    document.getElementById("result").textContent = JSON.stringify(result);
    await fetch("/__svg-audit-result", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(result),
    });
  }
})();
</script>
<img src="/__svg-audit-wait" alt="" width="1" height="1" style="position:absolute;opacity:0">
</body>
</html>`;

let resolveAuditResult!: (result: SvgLayoutAudit) => void;
let rejectAuditResult!: (error: unknown) => void;
let resolveAuditWait!: () => void;
const auditResultPromise = new Promise<SvgLayoutAudit>((resolve, reject) => {
  resolveAuditResult = resolve;
  rejectAuditResult = reject;
});
const auditWait = new Promise<void>((resolve) => {
  resolveAuditWait = resolve;
});
const noStoreHeaders = {
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
};

function sendResponse(
  response: ServerResponse,
  status: number,
  body: string | Uint8Array,
  headers: Record<string, string> = {},
): void {
  response.writeHead(status, headers);
  response.end(body);
}

async function requestBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
  }
  return Buffer.concat(chunks).toString("utf8");
}

const server = createServer((request, response) => {
  void (async () => {
    try {
      const url = new URL(request.url ?? "/", "http://127.0.0.1");
      if (url.pathname === "/__svg-audit") {
        sendResponse(response, 200, auditHtml, {
          ...noStoreHeaders,
          "content-type": "text/html; charset=utf-8",
          "content-security-policy": `default-src 'none'; script-src 'nonce-${auditNonce}'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data: blob:; frame-src blob:`,
        });
        return;
      }
      if (url.pathname === "/__svg-figures") {
        sendResponse(response, 200, JSON.stringify(figureNames), {
          ...noStoreHeaders,
          "content-type": "application/json; charset=utf-8",
        });
        return;
      }
      if (url.pathname === "/__svg-audit-wait") {
        await auditWait;
        sendResponse(
          response,
          200,
          Buffer.from("R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==", "base64"),
          { ...noStoreHeaders, "content-type": "image/gif" },
        );
        return;
      }
      if (url.pathname === "/__svg-audit-result" && request.method === "POST") {
        try {
          resolveAuditResult(parseSvgLayoutAudit(JSON.parse(await requestBody(request)), figureNames));
          sendResponse(response, 200, "ok", noStoreHeaders);
        } catch (error) {
          rejectAuditResult(error);
          sendResponse(response, 400, "invalid result", noStoreHeaders);
        } finally {
          resolveAuditWait();
        }
        return;
      }
      if (url.pathname.startsWith("/source/figures/")) {
        const name = decodeURIComponent(url.pathname.slice("/source/figures/".length));
        if (!figureNames.includes(name)) {
          sendResponse(response, 404, "Not found", noStoreHeaders);
          return;
        }
        const source = Buffer.from(await readBytes(path.join(figuresDirectory, name))).toString("utf8");
        sendResponse(response, 200, JSON.stringify({ source }), {
          ...noStoreHeaders,
          "content-type": "application/json; charset=utf-8",
        });
        return;
      }
      sendResponse(response, 404, "Not found", noStoreHeaders);
    } catch (error) {
      rejectAuditResult(error);
      sendResponse(response, 500, "internal error", noStoreHeaders);
    }
  })();
});

await new Promise<void>((resolve, reject) => {
  server.once("error", reject);
  server.listen(0, "127.0.0.1", () => resolve());
});
const address = server.address();
if (address === null || typeof address === "string") {
  throw new Error("SVG audit server did not bind a TCP port");
}
const serverPort = address.port;
function comparablePath(value: string): string {
  const resolved = path.resolve(value);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function isStrictlyInside(parent: string, target: string): boolean {
  const relative = path.relative(comparablePath(parent), comparablePath(target));
  return Boolean(relative) &&
    relative !== ".." &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative);
}

async function removeTemporaryProfile(directory: string): Promise<void> {
  const resolved = path.resolve(directory);
  const temporaryRoot = path.resolve(os.tmpdir());
  if (!isStrictlyInside(temporaryRoot, resolved)) {
    throw new Error(`Refusing to remove browser profile outside the temporary directory: ${resolved}`);
  }
  const stat = fs.lstatSync(resolved);
  if (!stat.isDirectory() || stat.isSymbolicLink()) {
    throw new Error(`Refusing to remove a non-directory browser profile: ${resolved}`);
  }
  if (!isStrictlyInside(fs.realpathSync(temporaryRoot), fs.realpathSync(resolved))) {
    throw new Error(`Refusing to remove browser profile through a symlink: ${resolved}`);
  }

  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      fs.rmSync(resolved, { recursive: true, force: true, maxRetries: 2, retryDelay: 50 });
      return;
    } catch {
      if (attempt === 19) {
        console.warn(`Could not remove temporary browser profile: ${resolved}`);
        return;
      }
      await sleep(100);
    }
  }
}

let result: SvgLayoutAudit;
let profile: string | undefined;
let child: ChildProcess | undefined;
let exited: Promise<number> | undefined;
let timeout: ReturnType<typeof setTimeout> | null = null;
try {
  profile = fs.mkdtempSync(path.join(os.tmpdir(), "cyberl-svg-layout-"));
  const browserEnvironment = { ...process.env };
  for (const name of [
    "ALL_PROXY",
    "HTTP_PROXY",
    "HTTPS_PROXY",
    "NO_PROXY",
    "all_proxy",
    "http_proxy",
    "https_proxy",
    "no_proxy",
  ]) {
    delete browserEnvironment[name];
  }
  child = spawnChild(browser, [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--no-first-run",
    "--no-default-browser-check",
    "--proxy-server=direct://",
    "--proxy-bypass-list=*",
    `--user-data-dir=${profile}`,
    "--dump-dom",
    `http://127.0.0.1:${serverPort}/__svg-audit`,
  ], {
    detached: process.platform !== "win32",
    env: browserEnvironment,
    stdio: ["ignore", "ignore", "ignore"],
  });
  exited = new Promise<number>((resolve, reject) => {
    child!.once("error", reject);
    child!.once("close", (code) => resolve(code ?? -1));
  });
  const outcome = await Promise.race([
    auditResultPromise.then(auditResult => ({ kind: "result" as const, auditResult })),
    exited.then(code => ({ kind: "exit" as const, code })),
    new Promise<{ kind: "timeout" }>((resolve) => {
      timeout = setTimeout(() => resolve({ kind: "timeout" }), 15000);
    }),
  ]);
  if (outcome.kind === "result") {
    result = outcome.auditResult;
  } else if (outcome.kind === "exit") {
    throw new Error(`Browser exited before reporting the SVG audit (exit ${outcome.code})`);
  } else {
    throw new Error("Browser audit timed out after 15 seconds");
  }
} finally {
  if (timeout !== null) clearTimeout(timeout);
  if (child !== undefined && exited !== undefined) {
    terminateProcessTree(child);
    await exited.catch(() => undefined);
  }
  try {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    });
  } finally {
    if (profile !== undefined) await removeTemporaryProfile(profile);
  }
}

const redacted = result.figures.filter(figure => figure.redactedSvg).map(figure => figure.name);
const problems = redacted.length > 0
  ? [...result.problems, `unsafe SVG content: ${redacted.join(", ")}`]
  : result.problems;

console.log(JSON.stringify({
  checked: result.checked,
  texts: result.figures.reduce((sum, figure) => sum + figure.texts, 0),
  containingBoxes: result.figures.reduce((sum, figure) => sum + figure.rects, 0),
  problems,
}, null, 2));

if (problems.length > 0) process.exit(1);
