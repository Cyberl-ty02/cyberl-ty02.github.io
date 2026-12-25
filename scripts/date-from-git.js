"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// plugins/date-from-git.ts
var date_from_git_exports = {};
__export(date_from_git_exports, {
  datesFromGit: () => datesFromGit,
  inspectGitLayout: () => inspectGitLayout,
  registerDateFromGit: () => registerDateFromGit
});
module.exports = __toCommonJS(date_from_git_exports);
var import_node_fs = __toESM(require("node:fs"));
var import_node_path = __toESM(require("node:path"));
var import_node_child_process = require("node:child_process");

// plugins/hexo-front-matter.ts
var frontMatterNamespace = __toESM(require("hexo-front-matter"));
var api = frontMatterNamespace;
var parseFrontMatter = api.parse;
var splitFrontMatter = api.split;

// plugins/date-from-git.ts
var import_isomorphic_git = __toESM(require("isomorphic-git"));
var import_moment2 = __toESM(require("moment"));

// plugins/date-metadata.ts
var import_moment = __toESM(require("moment"));
var minimumDateTimestamp = 1e3;
function isValidDateMetadata(value) {
  const timestamp = value instanceof Date ? value.getTime() : typeof value === "string" ? (0, import_moment.default)(value, import_moment.default.ISO_8601, true).valueOf() : Number.NaN;
  return Number.isFinite(timestamp) && timestamp > minimumDateTimestamp;
}

// plugins/date-from-git.ts
function inspectGitLayout(repoDir) {
  const dotGit = import_node_path.default.join(repoDir, ".git");
  const stat = import_node_fs.default.statSync(dotGit);
  if (stat.isDirectory()) {
    return { kind: "directory", gitDir: dotGit, commonDir: dotGit };
  }
  if (!stat.isFile()) throw new Error(`${dotGit} is neither a Git directory nor a gitdir file`);
  const pointer = import_node_fs.default.readFileSync(dotGit, "utf8").trim().match(/^gitdir:\s*(.+)$/iu)?.[1];
  if (!pointer) throw new Error(`${dotGit} does not contain a valid gitdir pointer`);
  const gitDir = import_node_path.default.resolve(repoDir, pointer);
  if (!import_node_fs.default.statSync(gitDir).isDirectory()) throw new Error(`Git private directory is invalid`);
  const commonDirFile = import_node_path.default.join(gitDir, "commondir");
  const commonDir = import_node_fs.default.existsSync(commonDirFile) ? import_node_path.default.resolve(gitDir, import_node_fs.default.readFileSync(commonDirFile, "utf8").trim()) : gitDir;
  if (!import_node_fs.default.statSync(commonDir).isDirectory()) throw new Error(`Git common directory is invalid`);
  return { kind: "git-file", gitDir, commonDir };
}
async function datesFromGit(repoDir, filePath, options = {}) {
  const layout = inspectGitLayout(repoDir);
  if (layout.kind === "git-file") {
    return datesFromGitCli(repoDir, filePath, options.gitExecutable ?? "git");
  }
  return datesFromIsomorphicGit(repoDir, filePath, options.gitExecutable ?? "git");
}
async function datesFromIsomorphicGit(repoDir, filePath, executable) {
  let relativePath = import_node_path.default.relative(repoDir, filePath).split(import_node_path.default.sep).join("/");
  let commitOid = await import_isomorphic_git.default.resolveRef({ fs: import_node_fs.default, dir: repoDir, ref: "HEAD" });
  const commits = [];
  while (commitOid) {
    const currentCommit = await import_isomorphic_git.default.readCommit({ fs: import_node_fs.default, dir: repoDir, oid: commitOid });
    const currentBlob = await blobOidAt(repoDir, commitOid, relativePath);
    if (!currentBlob) break;
    const parentOid = currentCommit.commit.parent[0];
    if (!parentOid) {
      commits.push(currentCommit);
      break;
    }
    if (!await commitExists(repoDir, parentOid)) {
      commits.push(currentCommit);
      break;
    }
    if (currentCommit.commit.parent.length > 1) {
      return datesFromGitCli(repoDir, filePath, executable, "merge");
    }
    const parentBlob = await blobOidAt(repoDir, parentOid, relativePath);
    if (parentBlob === currentBlob) {
      commitOid = parentOid;
      continue;
    }
    commits.push(currentCommit);
    if (!parentBlob) {
      const previousPath = await uniquePathForBlob(repoDir, parentOid, currentBlob);
      if (!previousPath) break;
      relativePath = previousPath;
    }
    commitOid = parentOid;
  }
  const now = (0, import_moment2.default)();
  return {
    created: commits.length > 0 ? (0, import_moment2.default)(commits.at(-1).commit.author.timestamp * 1e3) : now.clone(),
    updated: commits.length > 0 ? (0, import_moment2.default)(commits[0].commit.author.timestamp * 1e3) : now.clone()
  };
}
async function datesFromGitCli(repoDir, filePath, executable, history = "linked worktree") {
  const relativePath = import_node_path.default.relative(repoDir, filePath).split(import_node_path.default.sep).join("/");
  const args = [
    "--no-pager",
    "--literal-pathspecs",
    "-C",
    repoDir,
    "log",
    "--follow",
    "--diff-merges=combined",
    "--name-only",
    "--format=%x00%at%x00",
    "--",
    relativePath
  ];
  let output;
  try {
    output = await execFileUtf8(executable, args);
  } catch (error) {
    const code = error.code;
    if (code === "ENOENT") {
      throw new Error(
        `Git CLI is required for ${history} history, but "${executable}" was not found`,
        { cause: error }
      );
    }
    throw new Error(`Git CLI could not read ${history} history`, { cause: error });
  }
  const records = output.split("\0");
  const timestamps = [];
  for (let index = 1; index + 1 < records.length; index += 2) {
    const timestamp = Number(records[index].trim());
    if (records[index + 1].trim() && Number.isSafeInteger(timestamp) && timestamp > 0) {
      timestamps.push(timestamp);
    }
  }
  const now = (0, import_moment2.default)();
  return {
    created: timestamps.length > 0 ? (0, import_moment2.default)(timestamps.at(-1) * 1e3) : now.clone(),
    updated: timestamps.length > 0 ? (0, import_moment2.default)(timestamps[0] * 1e3) : now.clone()
  };
}
function execFileUtf8(executable, args) {
  return new Promise((resolve, reject) => {
    (0, import_node_child_process.execFile)(
      executable,
      args,
      {
        encoding: "utf8",
        env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" },
        maxBuffer: 1024 * 1024,
        windowsHide: true
      },
      (error, stdout) => {
        if (error) reject(error);
        else resolve(stdout);
      }
    );
  });
}
async function commitExists(repoDir, commitOid) {
  try {
    await import_isomorphic_git.default.readCommit({ fs: import_node_fs.default, dir: repoDir, oid: commitOid });
    return true;
  } catch (error) {
    if (error instanceof import_isomorphic_git.Errors.NotFoundError) return false;
    throw error;
  }
}
async function blobOidAt(repoDir, commitOid, filePath) {
  try {
    return (await import_isomorphic_git.default.readBlob({ fs: import_node_fs.default, dir: repoDir, oid: commitOid, filepath: filePath })).oid;
  } catch (error) {
    if (error instanceof import_isomorphic_git.Errors.NotFoundError) return null;
    throw error;
  }
}
async function uniquePathForBlob(repoDir, commitOid, blobOid) {
  let match = null;
  for (const candidate of await import_isomorphic_git.default.listFiles({ fs: import_node_fs.default, dir: repoDir, ref: commitOid })) {
    if (await blobOidAt(repoDir, commitOid, candidate) !== blobOid) continue;
    if (match) return null;
    match = candidate;
  }
  return match;
}
function originalDateMetadata(raw) {
  const parsed = parseFrontMatter(raw);
  return [parsed?.date, parsed?.updated];
}
function registerDateFromGit(runtime) {
  runtime.extend.filter.register("before_post_render", async (data) => {
    const filePath = import_node_path.default.resolve(runtime.config.source_dir, data.source);
    const [originalDate, originalUpdated] = originalDateMetadata(data.raw);
    const dateValid = isValidDateMetadata(originalDate);
    const updatedValid = isValidDateMetadata(originalUpdated);
    if (!dateValid || !updatedValid) {
      const dates = await datesFromGit(runtime.base_dir, filePath);
      if (!dateValid) {
        data.date = dates.created;
        runtime.log.info(
          `Post ${filePath} set "date" to ${data.date.format("YYYY-MM-DD HH:mm:ss")}`
        );
      }
      if (!updatedValid) {
        data.updated = dates.updated;
        runtime.log.info(
          `Post ${filePath} set "updated" to ${data.updated.format("YYYY-MM-DD HH:mm:ss")}`
        );
      }
    }
    return data;
  });
}
if (typeof hexo !== "undefined") registerDateFromGit(hexo);
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  datesFromGit,
  inspectGitLayout,
  registerDateFromGit
});
