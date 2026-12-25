import { describe, test } from "node:test";
import { expect } from "./expect.ts";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import {
  expandShareUrl, installShareRuntime, misskeyShareUrl, readSharePayload,
  shareText, type SharePayload,
} from "../frontend/share.ts";
import { readText } from "../tools/runtime-io.ts";

const { JSDOM } = require("jsdom") as {
  JSDOM: new (html: string, options: { url: string }) => { window: Window; };
};
const { load } = require("js-yaml") as {
  load: (text: string) => { share: { platforms: { name: string; link: string; icon: string }[] }; donate: { enable: boolean; platforms: unknown[] } };
};
const config = load(await readText("_config.kratos-rebirth.yml"));
const data: SharePayload = {
  title: "中文 & quotes ' \" #? / 🦋 $URL",
  url: "https://kagaranakaki.top/posts/%E4%B8%AD%E6%96%87/?a=1&b=two",
  summary: "摘要 & more #details", site: "水天树下",
};

function setup() {
  const dom = new JSDOM('<!doctype html><html><head><title>Fallback</title></head><body><a class="share" href="#">分享</a><div class="post-actions"></div><div id="kr-share-modal" class="active"><div class="kr-modal-title">分享</div><button class="kr-modal-close">关闭</button><div class="kr-modal-body"><p class="kr-share-message"></p><div id="kr-share-qr"></div><div class="kr-share-platforms"></div></div></div></body></html>', { url: "https://kagaranakaki.top/posts/first/" });
  const { window } = dom; const doc = window.document;
  for (const [name, content] of Object.entries({ "og:title": data.title, "og:url": data.url, "og:description": data.summary })) {
    const tag = doc.createElement("meta"); tag.setAttribute("property", name); tag.content = content; doc.head.append(tag);
  }
  for (const platform of config.share.platforms) {
    const button = doc.createElement("button"); button.className = "kr-share-platform-button";
    button.title = platform.name; button.setAttribute("onclick", `krShareModalOpenPlatform('${platform.link}')`);
    doc.querySelector(".kr-share-platforms")!.append(button);
  }
  const opened: string[] = [];
  Object.defineProperty(window, "open", { value: (url: string, target: string, features: string) => {
    expect(target).toBe("_blank"); expect(features).toBe("noopener,noreferrer"); opened.push(url); return null;
  } });
  const stop = installShareRuntime(window);
  const click = (name: string) => Array.from(doc.querySelectorAll<HTMLButtonElement>(".kr-share-platform-button")).find(x => x.title === name)!.click();
  return { window, doc, opened, click, stop };
}

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function dispatchWindowEvent(window: Window, type: string): void {
  const event = window.document.createEvent("Event");
  event.initEvent(type, false, false);
  window.dispatchEvent(event);
}

async function settleShare(): Promise<void> {
  for (let index = 0; index < 4; index += 1) await Promise.resolve();
}

describe("share link contracts", () => {
  test("every configured direct endpoint preserves URL, Unicode and reserved characters exactly once", () => {
    for (const platform of config.share.platforms.filter(x => !x.link.startsWith("#"))) {
      const url = new URL(expandShareUrl(platform.link, data));
      if (platform.name === "Bluesky") expect(url.searchParams.get("text")).toBe(shareText(data));
      else {
        expect(url.searchParams.get(platform.name === "Facebook" ? "u" : "url")).toBe(data.url);
        if (platform.name !== "Facebook") expect(url.searchParams.get("title")).toBe(data.title);
      }
      expect(url.hash).toBe("");
    }
  });
  test("does not navigate to injected or obsolete arbitrary endpoints", () => {
    expect(config.share.platforms.some(platform => /twitter|x\.com/iu.test(platform.name + platform.link + platform.icon))).toBeFalse();
    for (const template of [
      "javascript:alert(1)", "https://example.com/?url=$URL",
      "http://twitter.com/intent/tweet?text=$TITLE",
      "https://twitter.com/intent/tweet?text=$TITLE&url=$URL",
      "https://x.com/intent/tweet?text=$TITLE&url=$URL",
    ]) {
      expect(() => expandShareUrl(template, data)).toThrow();
    }
  });
  test("supports independent Misskey-compatible instances without changing share text", () => {
    for (const instance of ["misskey.example", "https://sharkey.example/", "https://例子.example"]) {
      const url = new URL(misskeyShareUrl(instance, data));
      expect(url.pathname).toBe("/share"); expect(url.searchParams.get("title")).toBe(data.title);
      expect(url.searchParams.get("url")).toBe(data.url);
    }
    for (const value of ["", "http://instance.example", "javascript:alert(1)", "https://user@instance.example", "https://instance.example/path", "https://instance.example/?redirect=1", "https://instance.example/#x"]) {
      expect(() => misskeyShareUrl(value, data)).toThrow();
    }
  });
});

describe("theme share adapter", () => {
  test("labels all platforms, uses the current canonical page after PJAX, and installs once", () => {
    const s = setup();
    expect(installShareRuntime(s.window)).toBe(s.stop);
    s.click("QQ"); expect(s.opened).toHaveLength(1);
    expect(s.doc.querySelectorAll(".blog-share-label")).toHaveLength(config.share.platforms.length);
    const canonical = s.doc.createElement("link"); canonical.rel = "canonical";
    canonical.href = "https://kagaranakaki.top/posts/second/#section"; s.doc.head.append(canonical);
    s.window.dispatchEvent(new (s.window as unknown as { Event: typeof Event }).Event("pjax:complete"));
    s.click("微博");
    expect(new URL(s.opened[1]!).searchParams.get("url")).toBe("https://kagaranakaki.top/posts/second/");
    expect(s.opened).toHaveLength(2); s.stop();
  });
  test("uses current PJAX metadata when the theme leaves the preceding canonical link behind", () => {
    const s = setup();
    const canonical = s.doc.createElement("link"); canonical.rel = "canonical";
    canonical.href = "https://kagaranakaki.top/posts/previous/"; s.doc.head.append(canonical);
    s.doc.querySelector<HTMLMetaElement>('meta[property="og:url"]')!.content = "https://kagaranakaki.top/posts/first/index.html";
    s.window.dispatchEvent(new (s.window as unknown as { Event: typeof Event }).Event("pjax:complete"));
    s.click("微博");
    expect(new URL(s.opened[0]!).searchParams.get("url")).toBe("https://kagaranakaki.top/posts/first/");
    expect(s.opened).toHaveLength(1); s.stop();
  });
  test("Bilibili uses an explicit copy-and-compose flow, never an invented prefill API", () => {
    const s = setup(); s.click("B站动态");
    expect(s.opened).toHaveLength(0);
    expect((s.doc.getElementById("blog-share-text") as HTMLTextAreaElement).value).toBe(shareText(data));
    const link = s.doc.querySelector<HTMLAnchorElement>("[data-bilibili]")!;
    expect(link.href).toBe("https://t.bilibili.com/"); expect(link.hidden).toBeFalse();
    expect(s.doc.getElementById("blog-share-status")?.textContent).toContain("自行发布"); s.stop();
  });
  test("copy falls back to a selected readable link when clipboard permission is absent", async () => {
    const s = setup(); s.click("复制链接"); await Promise.resolve();
    const field = s.doc.getElementById("blog-share-text") as HTMLTextAreaElement;
    expect(field.value).toBe(data.url); expect(field.selectionEnd).toBe(data.url.length);
    expect(s.doc.getElementById("blog-share-status")?.textContent).toContain("Ctrl/Cmd+C"); s.stop();
  });
  test("instance form opens only a validated target and reads current article metadata", () => {
    const s = setup(); s.click("Misskey / 分支");
    const input = s.doc.getElementById("blog-share-instance") as HTMLInputElement;
    const form = s.doc.querySelector<HTMLFormElement>('form[data-share-panel="instance"]')!;
    input.value = "https://sharkey.example";
    const EventType = (s.window as unknown as { Event: typeof Event }).Event;
    form.dispatchEvent(new EventType("submit", { cancelable: true }));
    expect(s.opened).toHaveLength(1); expect(new URL(s.opened[0]!).searchParams.get("url")).toBe(data.url);
    input.value = "https://user@bad.example"; form.dispatchEvent(new EventType("submit", { cancelable: true }));
    expect(s.opened).toHaveLength(1); s.stop();
  });
  test("WeChat QR is rendered locally from the canonical URL without a share redirect", () => {
    const s = setup(); let encoded = "";
    Object.assign(s.window, { QRCodeStyling: class {
      constructor(options: { data: string }) { encoded = options.data; }
      append() {}
    } });
    s.click("微信"); expect(encoded).toBe(data.url); expect(s.opened).toHaveLength(0);
    expect(s.doc.getElementById("kr-share-modal")?.classList.contains("share-show-qr")).toBeTrue(); s.stop();
  });
  test("clipboard success copies only the canonical URL", async () => {
    const s = setup(); let copied = "";
    Object.defineProperty(s.window.navigator, "clipboard", { value: { writeText: async (text: string) => { copied = text; } } });
    s.click("复制链接"); await Promise.resolve();
    expect(copied).toBe(data.url); expect(s.doc.getElementById("blog-share-status")?.textContent).toContain("已复制"); s.stop();
  });
  test("only the most recent copy in the same panel can set its status", async () => {
    const session = setup();
    const first = deferred<void>();
    let attempts = 0;
    Object.defineProperty(session.window.navigator, "clipboard", {
      value: { writeText: () => ++attempts === 1 ? first.promise : Promise.resolve() },
    });
    session.click("复制链接");
    session.doc.querySelector<HTMLButtonElement>('[data-share-panel="copy"] button')?.click();
    await settleShare();
    first.reject(new Error("late failure"));
    await settleShare();
    expect(session.doc.getElementById("blog-share-status")?.textContent).toContain("已复制");
    session.stop();
  });
  test("ignores delayed clipboard outcomes after a panel change, close, cleanup or PJAX", async () => {
    for (const transition of ["switch", "close", "cleanup", "pjax"] as const) {
      const s = setup();
      const pending = deferred<void>();
      Object.defineProperty(s.window.navigator, "clipboard", {
        configurable: true,
        value: { writeText: () => pending.promise },
      });
      s.click("复制链接");
      if (transition === "switch") s.click("Misskey / 分支");
      else if (transition === "cleanup") s.stop();
      else if (transition === "close") {
        Object.assign(s.window, {
          krCloseShareModal: () => {
            s.doc.getElementById("kr-share-modal")?.classList.remove("active");
          },
        });
        s.doc.querySelector<HTMLButtonElement>(".kr-modal-close")!.click();
      } else {
        dispatchWindowEvent(s.window, "pjax:before");
        dispatchWindowEvent(s.window, "pjax:complete");
      }
      pending.resolve();
      await settleShare();
      expect(s.doc.getElementById("blog-share-status")?.textContent).toBe("");
      if (transition === "switch") {
        expect(s.doc.querySelector<HTMLElement>('[data-share-panel="instance"]')?.hidden).toBeFalse();
      }
      s.stop();
    }
  });
  test("native sharing uses a draft and user cancellation is not an error", async () => {
    const s = setup(); let draft: ShareData | undefined;
    Object.defineProperty(s.window.navigator, "share", { value: async (value: ShareData) => {
      draft = value; const error = new Error("cancelled"); error.name = "AbortError"; throw error;
    } });
    s.click("系统分享"); await Promise.resolve();
    expect(draft).toEqual({ title: data.title, url: data.url });
    expect(s.opened).toHaveLength(0); expect(s.doc.getElementById("blog-share-status")?.textContent).toBe(""); s.stop();
  });
  test("native sharing reports current failures and completion without stale status updates", async () => {
    const failed = setup();
    Object.defineProperty(failed.window.navigator, "share", {
      configurable: true,
      value: async () => { throw new Error("unavailable"); },
    });
    failed.click("系统分享");
    await settleShare();
    expect(failed.doc.getElementById("blog-share-status")?.textContent).toContain("系统分享暂不可用");
    failed.stop();

    const completed = setup();
    const completion = deferred<void>();
    Object.defineProperty(completed.window.navigator, "share", {
      configurable: true,
      value: () => completion.promise,
    });
    completed.click("系统分享");
    completion.resolve();
    await settleShare();
    expect(completed.doc.getElementById("blog-share-status")?.textContent).toBe("");
    completed.stop();

    for (const transition of ["switch", "close", "pjax"] as const) {
      const stale = setup();
      const pending = deferred<void>();
      Object.defineProperty(stale.window.navigator, "share", {
        configurable: true,
        value: () => pending.promise,
      });
      stale.click("系统分享");
      if (transition === "switch") stale.click("Misskey / 分支");
      else if (transition === "close") {
        Object.assign(stale.window, {
          krCloseShareModal: () => {
            stale.doc.getElementById("kr-share-modal")?.classList.remove("active");
          },
        });
        stale.doc.querySelector<HTMLButtonElement>(".kr-modal-close")!.click();
      } else {
        dispatchWindowEvent(stale.window, "pjax:before");
        dispatchWindowEvent(stale.window, "pjax:complete");
      }
      pending.reject(new Error("late failure"));
      await settleShare();
      expect(stale.doc.getElementById("blog-share-status")?.textContent).toBe("");
      stale.stop();
    }
  });
  test("canonical metadata rejects executable protocols", () => {
    const s = setup(); const link = s.doc.createElement("link"); link.rel = "canonical"; link.href = "javascript:alert(1)"; s.doc.head.append(link);
    expect(() => readSharePayload(s.doc, s.window.location.href)).toThrow(); s.stop();
  });
});

describe("donation defaults", () => {
  test("theme and new-content scaffolds keep donations disabled without example payment codes", async () => {
    expect(config.donate.enable).toBeFalse(); expect(config.donate.platforms).toEqual([]);
    for (const name of ["post", "draft", "page"]) {
      const scaffold = await readText(`scaffolds/${name}.md`);
      expect(scaffold).toMatch(/^donate: false$/m);
    }
    expect(await readText("_config.kratos-rebirth.yml")).not.toContain("example_payment");
  });
});
