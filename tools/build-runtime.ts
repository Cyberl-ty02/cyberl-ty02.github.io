import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { rolldown } from "rolldown";

import { resolveCommentBuildSelection } from "./comment-provider-build.ts";
import {
  bundledRuntimeArtifacts,
  vendoredRuntimeArtifacts,
} from "./runtime-artifacts.ts";
import { transformStandaloneCss } from "./runtime-css.ts";

const commentBuild = resolveCommentBuildSelection(process.argv.slice(2));

for (const artifact of bundledRuntimeArtifacts) {
  const isCommentDispatcher = artifact.source === "frontend/comments.ts";
  if (artifact.format === "css") {
    const code = await readFile(artifact.source);
    await mkdir(dirname(artifact.output), { recursive: true });
    await writeFile(
      artifact.output,
      transformStandaloneCss(artifact.source, code, artifact.minify),
    );
    console.log(`${artifact.source} -> ${artifact.output}`);
    continue;
  }

  const external = "external" in artifact ? [...artifact.external] : null;
  const build = await rolldown({
    input: artifact.source,
    cwd: process.cwd(),
    platform: artifact.target,
    treeshake: true,
    logLevel: "warn",
    ...(external === null ? {} : { external }),
    ...(isCommentDispatcher && commentBuild.define !== undefined
      ? { transform: { define: { ...commentBuild.define } } }
      : {}),
  });
  try {
    const result = await build.generate({
      file: artifact.output,
      format: artifact.format,
      minify: artifact.minify,
      ...(isCommentDispatcher
        ? { postBanner: `/* comments-provider:${commentBuild.effectiveProvider} */` }
        : {}),
    });
    if (result.output.length !== 1 || result.output[0]?.type !== "chunk") {
      throw new Error(
        `${artifact.source}: expected 1 chunk, generated ${result.output.length} outputs`,
      );
    }
    await mkdir(dirname(artifact.output), { recursive: true });
    await writeFile(artifact.output, result.output[0].code);
  } finally {
    await build.close();
  }
  console.log(`${artifact.source} -> ${artifact.output}`);
}

for (const artifact of vendoredRuntimeArtifacts) {
  await mkdir(dirname(artifact.output), { recursive: true });
  await writeFile(artifact.output, await readFile(artifact.source));
  console.log(`${artifact.source} -> ${artifact.output}`);
}

console.log(
  `comments provider -> ${commentBuild.effectiveProvider}` +
    (commentBuild.override ? " (explicit preview override)" : " (config default)"),
);
if (commentBuild.endpointOverride) {
  console.log("comments endpoint -> isolated loopback http://127.0.0.1:8081");
}
