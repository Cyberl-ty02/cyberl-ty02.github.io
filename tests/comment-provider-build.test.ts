import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { assertContains, assertNotContains } from "./assertions.ts";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { rolldown } from "rolldown";

import { DEFAULT_COMMENT_PROVIDER } from "../frontend/comments/config.ts";
import type { CommentProviderName } from "../frontend/comments/types.ts";
import { resolveCommentBuildSelection } from "../tools/comment-provider-build.ts";
import { readText } from "../tools/runtime-io.ts";

const temporaryDirectories: string[] = [];

after(async () => {
  await Promise.all(
    temporaryDirectories.map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

async function buildAndReadProvider(
  override?: CommentProviderName,
  endpointOverride?: string,
): Promise<{ provider: CommentProviderName; endpoint: string | null; source: string }> {
  const args = [
    ...(override ? [`--comments=${override}`] : []),
    ...(endpointOverride ? [`--twikoo-endpoint=${endpointOverride}`] : []),
  ];
  const selection = resolveCommentBuildSelection(args);
  const outdir = await mkdtemp(join(tmpdir(), "cyberl-comments-provider-"));
  temporaryDirectories.push(outdir);

  const build = await rolldown({
    input: "frontend/comments.ts",
    cwd: process.cwd(),
    platform: "browser",
    treeshake: true,
    logLevel: "warn",
    ...(selection.define === undefined
      ? {}
      : { transform: { define: { ...selection.define } } }),
  });
  const outputPath = join(outdir, "comments.js");
  try {
    await build.write({
      file: outputPath,
      format: "esm",
      minify: true,
      postBanner: `/* comments-provider:${selection.effectiveProvider} */`,
    });
  } finally {
    await build.close();
  }
  const source = await readText(outputPath);
  const moduleUrl = `${pathToFileURL(outputPath).href}?case=${override ?? "default"}-${Date.now()}`;
  const generated = await import(moduleUrl) as {
    ACTIVE_COMMENT_PROVIDER: CommentProviderName;
    ACTIVE_TWIKOO_ENDPOINT: string | null;
  };
  return {
    provider: generated.ACTIVE_COMMENT_PROVIDER,
    endpoint: generated.ACTIVE_TWIKOO_ENDPOINT,
    source,
  };
}

describe("generated comment provider", () => {
  test("ordinary build reads DEFAULT_COMMENT_PROVIDER without a preview define", async () => {
    const selection = resolveCommentBuildSelection([]);
    assert.strictEqual(selection.override, null);
    assert.strictEqual(selection.define, undefined);
    assert.strictEqual(Object.hasOwn(selection, "define"), false);
    assert.strictEqual(selection.effectiveProvider, DEFAULT_COMMENT_PROVIDER);

    const generated = await buildAndReadProvider();
    assert.strictEqual(generated.provider, DEFAULT_COMMENT_PROVIDER);
    assertContains(generated.source, `comments-provider:${DEFAULT_COMMENT_PROVIDER}`);
  });

  for (const provider of ["twikoo", "disabled"] as const) {
    test(`explicit ${provider} build exports the selected provider`, async () => {
      const selection = resolveCommentBuildSelection([`--comments=${provider}`]);
      assert.strictEqual(Object.hasOwn(selection, "define"), true);

      const generated = await buildAndReadProvider(provider);
      assert.strictEqual(generated.provider, provider);
      assertContains(generated.source, `comments-provider:${provider}`);
    });
  }

  test("an explicit disabled preview does not change the following ordinary build", async () => {
    assert.strictEqual((await buildAndReadProvider("disabled")).provider, "disabled");
    assert.strictEqual((await buildAndReadProvider()).provider, DEFAULT_COMMENT_PROVIDER);
  });

  test("isolated preview embeds only the approved loopback endpoint", async () => {
    const isolated = await buildAndReadProvider("twikoo", "http://127.0.0.1:8081");
    assert.strictEqual(isolated.provider, "twikoo");
    assert.strictEqual(isolated.endpoint, "http://127.0.0.1:8081");
    assertNotContains(isolated.source, "cybltwicom.netlify.app");

    const ordinary = await buildAndReadProvider();
    assert.strictEqual(ordinary.provider, DEFAULT_COMMENT_PROVIDER);
    assert.strictEqual(ordinary.endpoint, "https://cybltwicom.netlify.app/.netlify/functions/twikoo");
  });

  test("rejects unsafe or mismatched endpoint preview arguments", () => {
    assert.throws(() => resolveCommentBuildSelection([
      "--comments=twikoo",
      "--twikoo-endpoint=https://cybltwicom.netlify.app/.netlify/functions/twikoo",
    ]), { message: /http:\/\/127\.0\.0\.1:8081/u });
    assert.throws(() => resolveCommentBuildSelection([
      "--comments=disabled",
      "--twikoo-endpoint=http://127.0.0.1:8081",
    ]), { message: /twikoo provider/u });
    assert.throws(() => resolveCommentBuildSelection([
      "--comments=twikoo",
      "--twikoo-endpoint=http://127.0.0.1:8081",
      "--twikoo-endpoint=http://127.0.0.1:8081",
    ]), { message: /--twikoo-endpoint/u });
  });

  test("rejects duplicate or unknown preview arguments", () => {
    assert.throws(() => resolveCommentBuildSelection(["--comments=legacy-waline"]), { message: /legacy-waline 已退役/u });
    assert.throws(() => resolveCommentBuildSelection(["--comments=unknown"]), { message: /不支持的评论预览提供者/u });
    assert.throws(() => resolveCommentBuildSelection([
      "--comments=twikoo",
      "--comments=disabled",
    ]), { message: /只能指定一个/u });
    assert.throws(() => resolveCommentBuildSelection(["--comment=disabled"]), { message: /不支持的评论构建参数/u });
    assert.throws(() => resolveCommentBuildSelection(["--comments"]), { message: /必须使用 --comments=<value>/u });
    assert.throws(() => resolveCommentBuildSelection(["--twikoo-endpoint="]), { message: /必须使用 --twikoo-endpoint=<value>/u });
  });

  test("generated production and disabled bundles contain no retired Waline chain", async () => {
    for (const provider of [undefined, "disabled"] as const) {
      const generated = await buildAndReadProvider(provider);
      assertNotContains(generated.source, "legacy-waline");
      assertNotContains(generated.source, "cyblwalcom.zeabur.app");
      assertNotContains(generated.source, "/comments/waline.js");
    }
  });
});
