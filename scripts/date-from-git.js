var __create = Object.create;
var __getProtoOf = Object.getPrototypeOf;
var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __hasOwnProp = Object.prototype.hasOwnProperty;
function __accessProp(key) {
  return this[key];
}
var __toESMCache_node;
var __toESMCache_esm;
var __toESM = (mod, isNodeMode, target) => {
  var canCache = mod != null && typeof mod === "object";
  if (canCache) {
    var cache = isNodeMode ? __toESMCache_node ??= new WeakMap : __toESMCache_esm ??= new WeakMap;
    var cached = cache.get(mod);
    if (cached)
      return cached;
  }
  target = mod != null ? __create(__getProtoOf(mod)) : {};
  const to = isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", { value: mod, enumerable: true }) : target;
  if (mod && typeof mod === "object" || typeof mod === "function") {
    for (let key of __getOwnPropNames(mod))
      if (!__hasOwnProp.call(to, key))
        __defProp(to, key, {
          get: __accessProp.bind(mod, key),
          enumerable: true
        });
  }
  if (canCache)
    cache.set(mod, to);
  return to;
};
var __toCommonJS = (from) => {
  var entry = (__moduleCache ??= new WeakMap).get(from), desc;
  if (entry)
    return entry;
  entry = __defProp({}, "__esModule", { value: true });
  if (from && typeof from === "object" || typeof from === "function") {
    for (var key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(entry, key))
        __defProp(entry, key, {
          get: __accessProp.bind(from, key),
          enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
        });
  }
  __moduleCache.set(from, entry);
  return entry;
};
var __moduleCache;
var __returnValue = (v) => v;
function __exportSetter(name, newValue) {
  this[name] = __returnValue.bind(null, newValue);
}
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, {
      get: all[name],
      enumerable: true,
      configurable: true,
      set: __exportSetter.bind(all, name)
    });
};

// plugins/date-from-git.ts
var exports_date_from_git = {};
__export(exports_date_from_git, {
  datesFromGit: () => datesFromGit,
  inspectGitLayout: () => inspectGitLayout,
  registerDateFromGit: () => registerDateFromGit
});
module.exports = __toCommonJS(exports_date_from_git);
var import_node_fs = __toESM(require("node:fs"));
var import_node_path = __toESM(require("node:path"));
var import_node_child_process = require("node:child_process");
var import_hexo_front_matter = __toESM(require("hexo-front-matter"));
var import_isomorphic_git = __toESM(require("isomorphic-git"));
var import_moment2 = __toESM(require("moment"));

// plugins/date-metadata.ts
var import_moment = __toESM(require("moment"));
var minimumDateTimestamp = 1000;
function isValidDateMetadata(value) {
  const timestamp = value instanceof Date ? value.getTime() : typeof value === "string" ? import_moment.default(value, import_moment.default.ISO_8601, true).valueOf() : Number.NaN;
  return Number.isFinite(timestamp) && timestamp > minimumDateTimestamp;
}

// plugins/date-from-git.ts
function inspectGitLayout(repoDir) {
  const dotGit = import_node_path.default.join(repoDir, ".git");
  const stat = import_node_fs.default.statSync(dotGit);
  if (stat.isDirectory()) {
    return { kind: "directory", gitDir: dotGit, commonDir: dotGit };
  }
  if (!stat.isFile())
    throw new Error(`${dotGit} is neither a Git directory nor a gitdir file`);
  const pointer = import_node_fs.default.readFileSync(dotGit, "utf8").trim().match(/^gitdir:\s*(.+)$/iu)?.[1];
  if (!pointer)
    throw new Error(`${dotGit} does not contain a valid gitdir pointer`);
  const gitDir = import_node_path.default.resolve(repoDir, pointer);
  if (!import_node_fs.default.statSync(gitDir).isDirectory())
    throw new Error(`Git private directory is invalid`);
  const commonDirFile = import_node_path.default.join(gitDir, "commondir");
  const commonDir = import_node_fs.default.existsSync(commonDirFile) ? import_node_path.default.resolve(gitDir, import_node_fs.default.readFileSync(commonDirFile, "utf8").trim()) : gitDir;
  if (!import_node_fs.default.statSync(commonDir).isDirectory())
    throw new Error(`Git common directory is invalid`);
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
    if (!currentBlob)
      break;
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
      if (!previousPath)
        break;
      relativePath = previousPath;
    }
    commitOid = parentOid;
  }
  const now = import_moment2.default();
  return {
    created: commits.length > 0 ? import_moment2.default(commits.at(-1).commit.author.timestamp * 1000) : now.clone(),
    updated: commits.length > 0 ? import_moment2.default(commits[0].commit.author.timestamp * 1000) : now.clone()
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
      throw new Error(`Git CLI is required for ${history} history, but "${executable}" was not found`, { cause: error });
    }
    throw new Error(`Git CLI could not read ${history} history`, { cause: error });
  }
  const records = output.split("\x00");
  const timestamps = [];
  for (let index = 1;index + 1 < records.length; index += 2) {
    const timestamp = Number(records[index].trim());
    if (records[index + 1].trim() && Number.isSafeInteger(timestamp) && timestamp > 0) {
      timestamps.push(timestamp);
    }
  }
  const now = import_moment2.default();
  return {
    created: timestamps.length > 0 ? import_moment2.default(timestamps.at(-1) * 1000) : now.clone(),
    updated: timestamps.length > 0 ? import_moment2.default(timestamps[0] * 1000) : now.clone()
  };
}
function execFileUtf8(executable, args) {
  return new Promise((resolve, reject) => {
    import_node_child_process.execFile(executable, args, {
      encoding: "utf8",
      env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" },
      maxBuffer: 1024 * 1024,
      windowsHide: true
    }, (error, stdout) => {
      if (error)
        reject(error);
      else
        resolve(stdout);
    });
  });
}
async function commitExists(repoDir, commitOid) {
  try {
    await import_isomorphic_git.default.readCommit({ fs: import_node_fs.default, dir: repoDir, oid: commitOid });
    return true;
  } catch (error) {
    if (error instanceof import_isomorphic_git.Errors.NotFoundError)
      return false;
    throw error;
  }
}
async function blobOidAt(repoDir, commitOid, filePath) {
  try {
    return (await import_isomorphic_git.default.readBlob({ fs: import_node_fs.default, dir: repoDir, oid: commitOid, filepath: filePath })).oid;
  } catch (error) {
    if (error instanceof import_isomorphic_git.Errors.NotFoundError)
      return null;
    throw error;
  }
}
async function uniquePathForBlob(repoDir, commitOid, blobOid) {
  let match = null;
  for (const candidate of await import_isomorphic_git.default.listFiles({ fs: import_node_fs.default, dir: repoDir, ref: commitOid })) {
    if (await blobOidAt(repoDir, commitOid, candidate) !== blobOid)
      continue;
    if (match)
      return null;
    match = candidate;
  }
  return match;
}
function originalDateMetadata(raw) {
  const parsed = import_hexo_front_matter.default.parse(raw);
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
        runtime.log.info(`Post ${filePath} set "date" to ${data.date.format("YYYY-MM-DD HH:mm:ss")}`);
      }
      if (!updatedValid) {
        data.updated = dates.updated;
        runtime.log.info(`Post ${filePath} set "updated" to ${data.updated.format("YYYY-MM-DD HH:mm:ss")}`);
      }
    }
    return data;
  });
}
if (typeof hexo !== "undefined")
  registerDateFromGit(hexo);
