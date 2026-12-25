import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { dirname, resolve } from "node:path";

import { resolveCommentBuildSelection } from "./comment-provider-build.ts";
import {
  bundledRuntimeArtifacts,
  vendoredRuntimeArtifacts,
} from "./runtime-artifacts.ts";

const commentBuild = resolveCommentBuildSelection(process.argv.slice(2));

for (const artifact of bundledRuntimeArtifacts) {
  const isCommentDispatcher = artifact.source === "frontend/comments.ts";
  const external = "external" in artifact ? [...artifact.external] : null;
  const result = await build({
    entryPoints: [artifact.source],
    outfile: artifact.output,
    bundle: true,
    platform: artifact.target,
    ...(artifact.format === "css" ? {} : { format: artifact.format }),
    minify: artifact.minify,
    write: false,
    ...(external === null ? {} : { external }),
    ...(isCommentDispatcher && commentBuild.define !== undefined
      ? { define: commentBuild.define }
      : {}),
    ...(isCommentDispatcher
      ? { banner: { js: `/* comments-provider:${commentBuild.effectiveProvider} */` } }
      : {}),
  });

  if (result.outputFiles.length !== 1) {
    throw new Error(
      `${artifact.source}: expected 1 output, generated ${result.outputFiles.length}`,
    );
  }
  const output = result.outputFiles[0]!;
  if (resolve(output.path) !== resolve(artifact.output)) {
    throw new Error(`${artifact.source}: expected ${artifact.output}, generated ${output.path}`);
  }
  await mkdir(dirname(artifact.output), { recursive: true });
  await writeFile(artifact.output, output.contents);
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
