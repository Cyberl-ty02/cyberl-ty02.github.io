import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { assertContains, assertNotContains } from "./assertions.ts";
import { readText } from "../tools/runtime-io.ts";

import {
  commentRuntimeConfig,
  DEFAULT_COMMENT_PROVIDER,
  isConfiguredTwikooEnvId,
  TWIKOO_NETLIFY_ENDPOINT,
} from "../frontend/comments/config.ts";
import { normalizeCommentPath } from "../frontend/comments/path.ts";
import {
  installCommentRuntime,
  type RuntimeWindow,
} from "../frontend/comments/runtime.ts";
import type {
  CommentProviderModule,
  CommentRuntimeConfig,
} from "../frontend/comments/types.ts";
import {
  createTwikooProvider,
  createTwikooPageViewTracker,
  fetchTwikooCommentCounts,
  installKatexBridge,
  protectAmbiguousInlineDollars,
  resolveTwikooCommentCounts,
  TWIKOO_CLIENT_URL,
  TWIKOO_KATEX_OPTIONS,
} from "../frontend/twikoo.ts";

class FakeWindow implements RuntimeWindow {
  loadComments: (() => Promise<void>) | null = null;
  location = {
    origin: "https://kagaranakaki.top",
    pathname: "/posts/current/",
  };
  listeners = new Map<string, Set<EventListener>>();

  addEventListener(type: string, listener: EventListener): void {
    const listeners = this.listeners.get(type) ?? new Set<EventListener>();
    listeners.add(listener);
    this.listeners.set(type, listeners);
  }

  removeEventListener(type: string, listener: EventListener): void {
    this.listeners.get(type)?.delete(listener);
  }

  dispatch(type: string): void {
    for (const listener of this.listeners.get(type) ?? []) listener(new Event(type));
  }
}

const emptyDocument = {
  createElement: () => ({}) as HTMLElement,
  querySelector: () => null,
  querySelectorAll: () => [],
} as unknown as Document;

function withProvider(
  provider: CommentRuntimeConfig["provider"],
  envId: string | null = null,
): CommentRuntimeConfig {
  return {
    ...commentRuntimeConfig,
    provider,
    twikoo: { ...commentRuntimeConfig.twikoo, envId },
  };
}

describe("comment provider configuration", () => {
  test("uses the production Twikoo endpoint as the default", () => {
    assert.strictEqual(DEFAULT_COMMENT_PROVIDER, "twikoo");
    assert.strictEqual(commentRuntimeConfig.provider, DEFAULT_COMMENT_PROVIDER);
    assert.strictEqual(commentRuntimeConfig.twikoo.envId, TWIKOO_NETLIFY_ENDPOINT);
    assert.strictEqual(TWIKOO_NETLIFY_ENDPOINT, "https://cybltwicom.netlify.app/.netlify/functions/twikoo");
  });

  test("rejects missing and placeholder Twikoo endpoints", () => {
    assert.strictEqual(isConfiguredTwikooEnvId(null), false);
    assert.strictEqual(isConfiguredTwikooEnvId("https://example.netlify.app/.netlify/functions/twikoo"), false);
    assert.strictEqual(isConfiguredTwikooEnvId("https://comments.invalid"), false);
    assert.strictEqual(isConfiguredTwikooEnvId(TWIKOO_NETLIFY_ENDPOINT), true);
    assert.strictEqual(isConfiguredTwikooEnvId("https://twikoo.kagaranakaki.top"), true);
    assert.strictEqual(isConfiguredTwikooEnvId("http://127.0.0.1:8081"), true);
    assert.strictEqual(isConfiguredTwikooEnvId("http://localhost:8081"), false);
    assert.strictEqual(isConfiguredTwikooEnvId("http://127.0.0.1:8080"), false);
    assert.throws(() => createTwikooProvider(withProvider("twikoo")), { message: /requires a configured endpoint/u });
    assert.throws(() => createTwikooPageViewTracker(withProvider("disabled")), { message: /requires a configured endpoint/u });
  });

  test("does not import or contact Twikoo when its endpoint is absent", async () => {
    const fakeWindow = new FakeWindow();
    let importCount = 0;
    const uninstall = installCommentRuntime(
      withProvider("twikoo"),
      fakeWindow,
      emptyDocument,
      async () => {
        importCount += 1;
        throw new Error("must not import");
      },
    );

    await Promise.resolve();
    assert.strictEqual(importCount, 0);
    uninstall();
  });

  test("supports a fully disabled provider without loading client code", async () => {
    const fakeWindow = new FakeWindow();
    let importCount = 0;
    const uninstall = installCommentRuntime(
      withProvider("disabled"),
      fakeWindow,
      emptyDocument,
      async () => {
        importCount += 1;
        throw new Error("must not import");
      },
    );
    await Promise.resolve();
    assert.strictEqual(importCount, 0);
    uninstall();
  });

  test("installs one PJAX listener pair and imports only the selected provider", async () => {
    const fakeWindow = new FakeWindow();
    const imports: string[] = [];
    let loads = 0;
    let disposals = 0;
    const module: CommentProviderModule = {
      createCommentProvider: () => ({
        dispose: () => {
          disposals += 1;
        },
        load: async () => {
          loads += 1;
        },
      }),
      createPageViewTracker: () => ({
        dispose: () => undefined,
        load: async () => undefined,
      }),
    };
    const importer = async (specifier: string): Promise<CommentProviderModule> => {
      imports.push(specifier);
      return module;
    };

    const config = withProvider(
      "twikoo",
      "https://twikoo.kagaranakaki.top/.netlify/functions/twikoo",
    );
    const firstUninstall = installCommentRuntime(config, fakeWindow, emptyDocument, importer);
    const secondUninstall = installCommentRuntime(config, fakeWindow, emptyDocument, importer);

    assert.strictEqual(firstUninstall, secondUninstall);
    assert.strictEqual(fakeWindow.listeners.get("pjax:before")?.size, 1);
    assert.strictEqual(fakeWindow.listeners.get("pjax:success")?.size, 1);
    assert.strictEqual(fakeWindow.listeners.get("pjax:complete")?.size, 1);
    await Promise.resolve();
    await Promise.resolve();
    assert.deepStrictEqual(imports, ["/comments/twikoo.js?v=20261226-1"]);
    assert.strictEqual(loads, 1);

    fakeWindow.dispatch("pjax:complete");
    await Promise.resolve();
    await Promise.resolve();
    assert.strictEqual(loads, 2);
    const assertCommentsUnloaded = (): void => {
      assert.strictEqual(fakeWindow.loadComments, null);
    };
    assertCommentsUnloaded();

    fakeWindow.dispatch("pjax:before");
    assertCommentsUnloaded();
    fakeWindow.dispatch("pjax:success");
    fakeWindow.dispatch("pjax:complete");
    assert.ok(fakeWindow.loadComments);
    await fakeWindow.loadComments();
    assert.strictEqual(imports.length, 1);
    assert.strictEqual(loads, 3);
    assert.ok(disposals >= 1);
    firstUninstall();
  });

  test("aborts an in-flight provider load before a PJAX replacement", async () => {
    const fakeWindow = new FakeWindow();
    const observed: { signal?: AbortSignal } = {};
    let releaseLoad: () => void = () => {
      throw new Error("load gate was not initialized");
    };
    const gate = new Promise<void>((resolve) => {
      releaseLoad = resolve;
    });
    const module: CommentProviderModule = {
      createCommentProvider: () => ({
        dispose: () => undefined,
        load: async (context) => {
          observed.signal = context.signal;
          await gate;
        },
      }),
      createPageViewTracker: () => ({
        dispose: () => undefined,
        load: async () => undefined,
      }),
    };
    const uninstall = installCommentRuntime(
      withProvider("twikoo", TWIKOO_NETLIFY_ENDPOINT),
      fakeWindow,
      emptyDocument,
      async () => module,
    );

    await Promise.resolve();
    await Promise.resolve();
    fakeWindow.dispatch("pjax:before");
    assert.strictEqual(observed.signal?.aborted, true);
    releaseLoad();
    await Promise.resolve();
    uninstall();
  });
});

describe("comment paths", () => {
  test("keeps directory permalinks and removes query strings", () => {
    assert.strictEqual(normalizeCommentPath("/posts/example/?from=index#comments", "/fallback/"), "/posts/example/");
    assert.strictEqual(normalizeCommentPath("/posts/example", "/fallback/"), "/posts/example/");
    assert.strictEqual(normalizeCommentPath("/posts/example/index.html", "/fallback/"), "/posts/example/");
    assert.strictEqual(normalizeCommentPath(undefined, "/"), "/");
    assert.strictEqual(normalizeCommentPath("/index.html", "/fallback/"), "/");
  });

  test("canonicalizes Chinese paths to one percent-encoded key", () => {
    const encoded = "/posts/%E4%B8%AD%E6%96%87%E6%A0%87%E9%A2%98/";
    assert.strictEqual(normalizeCommentPath("/posts/中文标题/", "/fallback/"), encoded);
    assert.strictEqual(normalizeCommentPath(encoded, "/fallback/"), encoded);
  });
});

describe("Twikoo PJAX initialization", () => {
  test("pins the client cache key to the vendored package version", async () => {
    const packageJson = JSON.parse(
      await readText(new URL("../package.json", import.meta.url)),
    ) as { devDependencies: { twikoo: string } };

    assert.strictEqual(packageJson.devDependencies.twikoo, "2.0.20");
    assert.strictEqual(TWIKOO_CLIENT_URL, `/comments/twikoo/twikoo.min.js?v=${packageJson.devDependencies.twikoo}`);
  });

  test("protects currency while preserving supported comment math delimiters", () => {
    assert.strictEqual(protectAmbiguousInlineDollars("USD $5 and $10; $5 to $10"), String.raw`USD \$5 and \$10; \$5 to \$10`);
    assert.strictEqual(protectAmbiguousInlineDollars(String.raw`$x$ costs \$5`), String.raw`$x$ costs \$5`);
    assert.strictEqual(protectAmbiguousInlineDollars(String.raw`$$x^2$$ and \(y\)`), String.raw`$$x^2$$ and \(y\)`);
    assert.strictEqual(protectAmbiguousInlineDollars("unclosed $ and $$"), String.raw`unclosed \$ and \$\$`);
  });

  test("installs one safe KaTeX auto-render bridge with ordered delimiters", () => {
    const fakeWindow = {} as Window;
    installKatexBridge(fakeWindow);
    const installed = fakeWindow.renderMathInElement;
    installKatexBridge(fakeWindow);

    assert.strictEqual(fakeWindow.renderMathInElement, installed);
    assert.deepStrictEqual(TWIKOO_KATEX_OPTIONS.delimiters.map(({ left }) => left), [
      "$$",
      "\\[",
      "\\(",
      "$",
    ]);
    assertContains(TWIKOO_KATEX_OPTIONS.ignoredTags, "pre");
    assertContains(TWIKOO_KATEX_OPTIONS.ignoredTags, "code");
    assert.strictEqual(TWIKOO_KATEX_OPTIONS.throwOnError, false);
    assert.strictEqual(TWIKOO_KATEX_OPTIONS.trust, false);
  });

  test("serializes init calls and never reuses an old page mount selector", async () => {
    type FakeMount = HTMLElement & { isConnected: boolean };
    const mounts: FakeMount[] = [];
    const fakeDocument = {
      createElement: () => {
        const mount = {
          dataset: {},
          id: "",
          isConnected: false,
          replaceChildren: () => undefined,
        } as unknown as FakeMount;
        mounts.push(mount);
        return mount;
      },
      querySelectorAll: () => [],
    } as unknown as Document;
    const makeContainer = () => {
      let child: FakeMount | undefined;
      return {
        replaceChildren(next?: FakeMount) {
          if (child) child.isConnected = false;
          child = next;
          if (child) child.isConnected = true;
        },
      } as unknown as HTMLElement;
    };

    let releaseFirstInit: () => void = () => undefined;
    let markFirstInitStarted: () => void = () => undefined;
    const firstInitGate = new Promise<void>((resolve) => {
      releaseFirstInit = resolve;
    });
    const firstInitStarted = new Promise<void>((resolve) => {
      markFirstInitStarted = resolve;
    });
    const selectors: string[] = [];
    const mathOptions: Array<typeof TWIKOO_KATEX_OPTIONS> = [];
    const client = {
      getCommentsCount: async () => [],
      getVisitorsCount: async () => ({ time: 0, updated: 1 }),
      init: async ({ el, katex: options }: {
        el: string;
        envId: string;
        katex: typeof TWIKOO_KATEX_OPTIONS;
        path: string;
      }) => {
        selectors.push(el);
        mathOptions.push(options);
        if (selectors.length === 1) {
          markFirstInitStarted();
          await firstInitGate;
        }
      },
    };
    const provider = createTwikooProvider(
      withProvider("twikoo", TWIKOO_NETLIFY_ENDPOINT),
      async () => client,
    );
    const firstAbort = new AbortController();
    const secondAbort = new AbortController();
    const firstLoad = provider.load({
      container: makeContainer(),
      document: fakeDocument,
      path: "/posts/first/",
      pathname: "/posts/first/",
      signal: firstAbort.signal,
    });
    await firstInitStarted;
    assert.deepStrictEqual(selectors, ["#twikoo-1"]);
    firstAbort.abort();
    const secondLoad = provider.load({
      container: makeContainer(),
      document: fakeDocument,
      path: "/posts/second/",
      pathname: "/posts/second/",
      signal: secondAbort.signal,
    });
    releaseFirstInit();
    await Promise.all([firstLoad, secondLoad]);

    assert.strictEqual(selectors.length, 2);
    assert.deepStrictEqual(mathOptions, [TWIKOO_KATEX_OPTIONS, TWIKOO_KATEX_OPTIONS]);
    assert.notStrictEqual(selectors[0], selectors[1]);
    assert.strictEqual(mounts[0]?.isConnected, false);
    provider.dispose();
  });
});

describe("Twikoo comment counts", () => {
  test("batches unique paths and treats missing rows as zero", async () => {
    const requested: string[][] = [];
    const counts = await resolveTwikooCommentCounts(
      ["/a/", "/a/", "/b/"],
      async (paths) => {
        requested.push(paths);
        return [{ url: "/a/", count: 3 }];
      },
    );

    assert.deepStrictEqual(requested, [["/a/", "/b/"]]);
    assert.strictEqual(counts.get("/a/"), 3);
    assert.strictEqual(counts.get("/b/"), 0);
  });

  test("returns an explicit error state when the API fails", async () => {
    const result = await fetchTwikooCommentCounts(["/a/"], async () => {
      throw new Error("offline");
    });
    assert.strictEqual(result.status, "error");
    if (result.status === "error") assert.strictEqual(result.failure, "request");
  });

  test("accepts valid zero counts while rejecting invalid records as response errors", async () => {
    const zero = await resolveTwikooCommentCounts(["/zero/", "/missing/"], async () => [
      { url: "/zero/", count: 0 },
    ]);
    assert.strictEqual(zero.get("/zero/"), 0);
    assert.strictEqual(zero.get("/missing/"), 0);

    for (const response of [
      null,
      {},
      "not-an-array",
      [null],
      [{ url: "/a/" }],
      [{ url: "", count: 1 }],
      [{ url: "/a/", count: -1 }],
      [{ url: "/a/", count: 1.5 }],
      [{ url: "/a/", count: Number.NaN }],
      [{ url: "/a/", count: Number.POSITIVE_INFINITY }],
      [{ url: "/a/", count: "3" }],
      [{ url: "/a/", count: true }],
    ]) {
      await assert.rejects(resolveTwikooCommentCounts(["/a/"], async () => response), { message: /Twikoo/u });
      const result = await fetchTwikooCommentCounts(["/a/"], async () => response);
      assert.strictEqual(result.status, "error");
      if (result.status === "error") assert.strictEqual(result.failure, "invalid-response");
    }
  });

  test("rejects duplicate normalized paths and ignores well-formed out-of-scope rows", async () => {
    await assert.rejects(resolveTwikooCommentCounts(["/a/"], async () => [
        { url: "/a/", count: 1 },
        { url: "/a", count: 2 },
      ]), { message: /重复路径/u });

    const counts = await resolveTwikooCommentCounts(["/a/"], async () => [
      { url: "/a/", count: 2 },
      { url: "/other/", count: 99 },
    ]);
    assert.strictEqual(counts.get("/a/"), 2);
    assert.strictEqual(counts.has("/other/"), false);
  });

  test("updates comment counts without changing pageview visibility", async () => {
    const pageviewWrapper = { hidden: false };
    const pageview = {
      closest: () => pageviewWrapper,
    } as unknown as HTMLElement;
    const comment = {
      dataset: { path: "/posts/hello-world/hello-world/" },
      textContent: "",
    } as unknown as HTMLElement;
    const document = {
      querySelectorAll: (selector: string) => {
        if (selector === ".pageview-count") return [pageview];
        if (selector === ".comment-count") return [comment];
        return [];
      },
    } as unknown as Document;
    const provider = createTwikooProvider(
      withProvider("twikoo", TWIKOO_NETLIFY_ENDPOINT),
      async () => ({
        getCommentsCount: async () => [{
          url: "/posts/hello-world/hello-world/",
          count: 6,
        }],
        getVisitorsCount: async () => ({ time: 5, updated: 1 }),
        init: async () => undefined,
      }),
    );

    await provider.load({
      container: null,
      document,
      path: "/posts/hello-world/hello-world/",
      pathname: "/posts/hello-world/hello-world/",
      signal: new AbortController().signal,
    });

    assert.strictEqual(comment.textContent, "6");
    assert.strictEqual(comment.dataset.countState, "ready");
    assert.strictEqual(pageviewWrapper.hidden, false);
    provider.dispose();
  });
});

interface FakePageView {
  element: HTMLElement;
  wrapper: { hidden: boolean };
}

function fakePageView(path = "/posts/current/"): FakePageView {
  const wrapper = { hidden: false };
  const element = {
    dataset: { path },
    hidden: false,
    textContent: "",
    title: "",
    closest: (selector: string) => selector === "li" ? wrapper : null,
    removeAttribute: (name: string) => {
      if (name === "title") element.title = "";
    },
  } as unknown as HTMLElement;
  return { element, wrapper };
}

function pageViewDocument(getElement: () => HTMLElement | null): Document {
  return {
    createElement: () => ({}) as HTMLElement,
    querySelector: (selector: string) =>
      selector === ".pageview-count" ? getElement() : null,
    querySelectorAll: (selector: string) =>
      selector === ".pageview-count" && getElement() ? [getElement()] : [],
  } as unknown as Document;
}

async function settleRuntime(): Promise<void> {
  for (let index = 0; index < 8; index += 1) await Promise.resolve();
}

describe("Twikoo article page views", () => {
  test("uses one normalized path request and renders only a confirmed response", async () => {
    const requests: Array<{ envId: string; path: string }> = [];
    const view = fakePageView("/posts/example?from=index#top");
    const tracker = createTwikooPageViewTracker(
      withProvider("twikoo", TWIKOO_NETLIFY_ENDPOINT),
      async () => ({
        getCommentsCount: async () => [],
        getVisitorsCount: async (options) => {
          requests.push(options);
          return { time: 12, updated: 1 };
        },
        init: async () => undefined,
      }),
    );

    await tracker.load({
      document: pageViewDocument(() => view.element),
      path: view.element.dataset.path!,
      signal: new AbortController().signal,
      viewId: 1,
    });

    assert.deepStrictEqual(requests, [{
      envId: TWIKOO_NETLIFY_ENDPOINT,
      path: "/posts/example/",
    }]);
    assert.strictEqual(view.element.textContent, "12");
    assert.strictEqual(view.element.dataset.countState, "ready");
    assertContains(view.element.title, "本次访问已计入后续统计");
    assert.strictEqual(view.wrapper.hidden, false);
  });

  test("does not invent a count when time or increment evidence is invalid", async () => {
    for (const response of [
      null,
      [],
      "12",
      { time: 3 },
      { time: "3", updated: 1 },
      { time: -1, updated: 1 },
      { time: Number.NaN, updated: 1 },
      { time: 4, updated: 0 },
      { time: 4, updated: true },
    ]) {
      const view = fakePageView();
      let requests = 0;
      const tracker = createTwikooPageViewTracker(
        withProvider("twikoo", TWIKOO_NETLIFY_ENDPOINT),
        async () => ({
          getCommentsCount: async () => [],
          getVisitorsCount: async () => {
            requests += 1;
            return response;
          },
          init: async () => undefined,
        }),
      );
      const context = {
        document: pageViewDocument(() => view.element),
        path: "/posts/current/",
        signal: new AbortController().signal,
        viewId: 1,
      };
      await tracker.load(context);
      await tracker.load(context);
      assert.strictEqual(requests, 1);
      assert.strictEqual(view.element.textContent, "—");
      assert.strictEqual(view.element.dataset.countState, "error");
    }
  });

  test("does not retry an uncertain request failure within the same view", async () => {
    const view = fakePageView();
    let requests = 0;
    const tracker = createTwikooPageViewTracker(
      withProvider("twikoo", TWIKOO_NETLIFY_ENDPOINT),
      async () => ({
        getCommentsCount: async () => [],
        getVisitorsCount: async () => {
          requests += 1;
          throw new Error("timeout after send");
        },
        init: async () => undefined,
      }),
    );
    const context = {
      document: pageViewDocument(() => view.element),
      path: "/posts/current/",
      signal: new AbortController().signal,
      viewId: 1,
    };
    await tracker.load(context);
    await tracker.load(context);
    assert.strictEqual(requests, 1);
    assert.strictEqual(view.element.dataset.countState, "error");
  });

  test("reapplies one view result to rebuilt DOM without another request", async () => {
    let current = fakePageView();
    let requests = 0;
    const document = pageViewDocument(() => current.element);
    const tracker = createTwikooPageViewTracker(
      withProvider("twikoo", TWIKOO_NETLIFY_ENDPOINT),
      async () => ({
        getCommentsCount: async () => [],
        getVisitorsCount: async () => {
          requests += 1;
          return { time: 8, updated: 1 };
        },
        init: async () => undefined,
      }),
    );
    const context = {
      document,
      path: "/posts/current/",
      signal: new AbortController().signal,
      viewId: 1,
    };
    await tracker.load(context);
    current = fakePageView();
    await tracker.load(context);
    assert.strictEqual(requests, 1);
    assert.strictEqual(current.element.textContent, "8");
  });

  test("prevents an old asynchronous result from updating a new article", async () => {
    const first = fakePageView("/posts/first/");
    const second = fakePageView("/posts/second/");
    let current = first;
    let releaseFirst: (value: unknown) => void = () => undefined;
    const firstResponse = new Promise<unknown>((resolve) => {
      releaseFirst = resolve;
    });
    let requests = 0;
    const tracker = createTwikooPageViewTracker(
      withProvider("twikoo", TWIKOO_NETLIFY_ENDPOINT),
      async () => ({
        getCommentsCount: async () => [],
        getVisitorsCount: async () => {
          requests += 1;
          return requests === 1 ? firstResponse : { time: 21, updated: 1 };
        },
        init: async () => undefined,
      }),
    );
    const firstLoad = tracker.load({
      document: pageViewDocument(() => current.element),
      path: "/posts/first/",
      signal: new AbortController().signal,
      viewId: 1,
    });
    await Promise.resolve();
    current = second;
    await tracker.load({
      document: pageViewDocument(() => current.element),
      path: "/posts/second/",
      signal: new AbortController().signal,
      viewId: 2,
    });
    releaseFirst({ time: 2, updated: 1 });
    await firstLoad;
    assert.strictEqual(second.element.textContent, "21");
    assert.strictEqual(requests, 2);
  });

  test("counts initial, PJAX and history views once while ignoring comment reloads", async () => {
    const fakeWindow = new FakeWindow();
    let current = fakePageView();
    const document = pageViewDocument(() => current.element);
    const requestedPaths: string[] = [];
    let commentLoads = 0;
    const module: CommentProviderModule = {
      createCommentProvider: () => ({
        dispose: () => undefined,
        load: async () => {
          commentLoads += 1;
        },
      }),
      createPageViewTracker: (config) => createTwikooPageViewTracker(config, async () => ({
        getCommentsCount: async () => [],
        getVisitorsCount: async ({ path }) => {
          requestedPaths.push(path);
          return { time: requestedPaths.length, updated: 1 };
        },
        init: async () => undefined,
      })),
    };
    const importer = async () => module;
    const uninstall = installCommentRuntime(
      withProvider("twikoo", TWIKOO_NETLIFY_ENDPOINT),
      fakeWindow,
      document,
      importer,
    );
    assert.strictEqual(installCommentRuntime(
      withProvider("twikoo", TWIKOO_NETLIFY_ENDPOINT),
      fakeWindow,
      document,
      importer,
    ), uninstall);
    await settleRuntime();
    assert.deepStrictEqual(requestedPaths, ["/posts/current/"]);

    fakeWindow.dispatch("pjax:before");
    fakeWindow.location.pathname = "/posts/next/";
    current = fakePageView("/posts/next/");
    fakeWindow.dispatch("pjax:success");
    fakeWindow.dispatch("pjax:complete");
    await settleRuntime();
    assert.deepStrictEqual(requestedPaths, ["/posts/current/", "/posts/next/"]);

    await fakeWindow.loadComments?.();
    await fakeWindow.loadComments?.();
    assert.ok(commentLoads >= 2);
    assert.strictEqual(requestedPaths.length, 2);

    fakeWindow.location.pathname = "/posts/current/";
    current = fakePageView("/posts/current/");
    fakeWindow.dispatch("pjax:complete");
    await settleRuntime();
    assert.deepStrictEqual(requestedPaths, [
      "/posts/current/",
      "/posts/next/",
      "/posts/current/",
    ]);
    uninstall();
  });

  test("counts a post without a comments container, including comments:false output", async () => {
    const fakeWindow = new FakeWindow();
    const view = fakePageView("/posts/no-comments/");
    let requests = 0;
    const module: CommentProviderModule = {
      createCommentProvider: () => ({ dispose: () => undefined, load: async () => undefined }),
      createPageViewTracker: (config) => createTwikooPageViewTracker(config, async () => ({
        getCommentsCount: async () => [],
        getVisitorsCount: async () => {
          requests += 1;
          return { time: 0, updated: 1 };
        },
        init: async () => undefined,
      })),
    };
    const uninstall = installCommentRuntime(
      withProvider("twikoo", TWIKOO_NETLIFY_ENDPOINT),
      fakeWindow,
      pageViewDocument(() => view.element),
      async () => module,
    );
    await settleRuntime();
    assert.strictEqual(requests, 1);
    assert.strictEqual(view.element.textContent, "0");
    uninstall();
  });

  test("never tracks disabled, loopback, preview or non-article pages", async () => {
    for (const origin of [
      "http://localhost:4000",
      "http://127.0.0.1:4000",
      "http://[::1]:4000",
      "https://preview.example.test",
    ]) {
      const fakeWindow = new FakeWindow();
      fakeWindow.location.origin = origin;
      const view = fakePageView();
      let imports = 0;
      let trackerCreations = 0;
      const module: CommentProviderModule = {
        createCommentProvider: () => ({ dispose: () => undefined, load: async () => undefined }),
        createPageViewTracker: () => {
          trackerCreations += 1;
          return { dispose: () => undefined, load: async () => undefined };
        },
      };
      const uninstall = installCommentRuntime(
        withProvider("twikoo", TWIKOO_NETLIFY_ENDPOINT),
        fakeWindow,
        pageViewDocument(() => view.element),
        async () => {
          imports += 1;
          return module;
        },
      );
      await settleRuntime();
      assert.strictEqual(imports, 1); // Existing comments still load independently.
      assert.strictEqual(trackerCreations, 0);
      assert.strictEqual(view.wrapper.hidden, true);
      uninstall();
    }

    const disabledWindow = new FakeWindow();
    const disabledView = fakePageView();
    let disabledImports = 0;
    const uninstallDisabled = installCommentRuntime(
      withProvider("disabled"),
      disabledWindow,
      pageViewDocument(() => disabledView.element),
      async () => {
        disabledImports += 1;
        throw new Error("must not import");
      },
    );
    await settleRuntime();
    assert.strictEqual(disabledImports, 0);
    assert.strictEqual(disabledView.wrapper.hidden, true);
    uninstallDisabled();

    const listingWindow = new FakeWindow();
    listingWindow.location.pathname = "/categories/dev/";
    let pageViewTrackerCreations = 0;
    const module: CommentProviderModule = {
      createCommentProvider: () => ({ dispose: () => undefined, load: async () => undefined }),
      createPageViewTracker: () => {
        pageViewTrackerCreations += 1;
        return { dispose: () => undefined, load: async () => undefined };
      },
    };
    const uninstallListing = installCommentRuntime(
      withProvider("twikoo", TWIKOO_NETLIFY_ENDPOINT),
      listingWindow,
      pageViewDocument(() => null),
      async () => module,
    );
    await settleRuntime();
    assert.strictEqual(pageViewTrackerCreations, 0);
    uninstallListing();
  });
});

describe("rendered comment contract", () => {
  test("keeps a lazy provider-neutral container and theme-aware styles", async () => {
    const themeConfig = await readText("_config.kratos-rebirth.yml");
    const css = await readText("frontend/comments.css");
    assertContains(themeConfig, "data-comments-container");
    assertContains(themeConfig, 'class="kr-comments lazy-load"');
    assertContains(css, 'html[data-theme="dark"] #comments-root');
  });

  test("keeps the upstream count class only as a template compatibility marker", async () => {
    const themeConfig = await readText("_config.kratos-rebirth.yml");
    assertContains(themeConfig, "comment-count waline-comment-count");
    assertNotContains(themeConfig, '/comments/waline.css?v=');
    assertNotContains(themeConfig, '/comments/waline-overrides.css?v=');
  });

  test("renders page views only on posts without Twikoo's implicit counter id", async () => {
    const themeConfig = await readText("_config.kratos-rebirth.yml");
    assertContains(themeConfig, "pageview-count waline-pageview-count");
    assertNotContains(themeConfig, 'id="twikoo_visitors"');
    const visitSection = themeConfig.split("visit_count:")[1]?.split("additional_injections:")[0];
    assertContains(visitSection, "- post");
    assertNotContains(visitSection, "- index");
    assertContains(themeConfig, "/comments/comments.js?v=20261226-1");
  });
});
