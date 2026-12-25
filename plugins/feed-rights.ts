import { text } from "node:stream/consumers";

export const licenseUrl =
  "https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/LICENSE";
export const atomLicenseNotice =
  `MIT + NO CLAUDE License (MITNC-1.0), SPDX: LicenseRef-MITNC-1.0; ` +
  `historical versions and third-party resources retain their own licenses; ` +
  `full terms: ${licenseUrl}`;

interface HexoRuntime {
  extend: {
    filter: {
      register(name: "after_generate", fn: () => void | Promise<void>): void;
    };
  };
  route: {
    get(path: string): NodeJS.ReadableStream | undefined;
    set(path: string, data: string): void;
  };
}

declare const hexo: HexoRuntime | undefined;

export function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function replaceAtomRights(atom: string): string {
  const rights = /<rights(?:\s[^>]*)?>[\s\S]*?<\/rights>/u;
  if (!rights.test(atom)) throw new Error("Atom feed is missing <rights>");
  return atom.replace(rights, `<rights>${escapeXml(atomLicenseNotice)}</rights>`);
}

export function registerFeedRights(runtime: HexoRuntime): void {
  runtime.extend.filter.register("after_generate", async () => {
    const path = "atom.xml";
    const stream = runtime.route.get(path);
    if (!stream) throw new Error("Atom feed is missing");
    runtime.route.set(path, replaceAtomRights(await text(stream)));
  });
}

if (typeof hexo !== "undefined") registerFeedRights(hexo);
