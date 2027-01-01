Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });
// \0rolldown/runtime.js
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
	if (from && typeof from === "object" || typeof from === "function") {
		for (let key of __getOwnPropNames(from)) {
			if (!__hasOwnProp.call(to, key) && key !== except) {
				desc = __getOwnPropDesc(from, key);
				__defProp(to, key, {
					get: desc && desc.get && !desc.configurable ? desc.get : () => from[key],
					enumerable: !desc || desc.enumerable
				});
			}
		}
	}
	return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
	value: mod,
	enumerable: true
}) : target, mod));

let node_fs = require("node:fs");
let node_path = require("node:path");
let node_child_process = require("node:child_process");
let hexo_front_matter = require("hexo-front-matter");
let isomorphic_git = require("isomorphic-git");
let moment = require("moment");
node_fs = __toESM(node_fs);
node_path = __toESM(node_path);
hexo_front_matter = __toESM(hexo_front_matter);
isomorphic_git = __toESM(isomorphic_git);
moment = __toESM(moment);

// plugins/hexo-front-matter.ts
const api = hexo_front_matter;
const parseFrontMatter = api.parse;
const splitFrontMatter = api.split;

// plugins/date-metadata.ts
const minimumDateTimestamp = 1e3;
function isValidDateMetadata(value) {
	const timestamp = value instanceof Date ? value.getTime() : typeof value === "string" ? (0, moment.default)(value, moment.default.ISO_8601, true).valueOf() : NaN;
	return Number.isFinite(timestamp) && timestamp > minimumDateTimestamp;
}

// plugins/date-from-git.ts
function inspectGitLayout(repoDir) {
	const dotGit = node_path.default.join(repoDir, ".git");
	const stat = node_fs.default.statSync(dotGit);
	if (stat.isDirectory()) return {
		kind: "directory",
		gitDir: dotGit,
		commonDir: dotGit
	};
	if (!stat.isFile()) throw new Error(`${dotGit} is neither a Git directory nor a gitdir file`);
	const pointer = node_fs.default.readFileSync(dotGit, "utf8").trim().match(/^gitdir:\s*(.+)$/iu)?.[1];
	if (!pointer) throw new Error(`${dotGit} does not contain a valid gitdir pointer`);
	const gitDir = node_path.default.resolve(repoDir, pointer);
	if (!node_fs.default.statSync(gitDir).isDirectory()) throw new Error(`Git private directory is invalid`);
	const commonDirFile = node_path.default.join(gitDir, "commondir");
	const commonDir = node_fs.default.existsSync(commonDirFile) ? node_path.default.resolve(gitDir, node_fs.default.readFileSync(commonDirFile, "utf8").trim()) : gitDir;
	if (!node_fs.default.statSync(commonDir).isDirectory()) throw new Error(`Git common directory is invalid`);
	return {
		kind: "git-file",
		gitDir,
		commonDir
	};
}
async function datesFromGit(repoDir, filePath, options = {}) {
	if (inspectGitLayout(repoDir).kind === "git-file") return datesFromGitCli(repoDir, filePath, options.gitExecutable ?? "git");
	return datesFromIsomorphicGit(repoDir, filePath, options.gitExecutable ?? "git");
}
async function datesFromIsomorphicGit(repoDir, filePath, executable) {
	let relativePath = node_path.default.relative(repoDir, filePath).split(node_path.default.sep).join("/");
	let commitOid = await isomorphic_git.default.resolveRef({
		fs: node_fs.default,
		dir: repoDir,
		ref: "HEAD"
	});
	const commits = [];
	while (commitOid) {
		const currentCommit = await isomorphic_git.default.readCommit({
			fs: node_fs.default,
			dir: repoDir,
			oid: commitOid
		});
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
		if (currentCommit.commit.parent.length > 1) return datesFromGitCli(repoDir, filePath, executable, "merge");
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
	const now = (0, moment.default)();
	return {
		created: commits.length > 0 ? (0, moment.default)(commits.at(-1).commit.author.timestamp * 1e3) : now.clone(),
		updated: commits.length > 0 ? (0, moment.default)(commits[0].commit.author.timestamp * 1e3) : now.clone()
	};
}
async function datesFromGitCli(repoDir, filePath, executable, history = "linked worktree") {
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
		node_path.default.relative(repoDir, filePath).split(node_path.default.sep).join("/")
	];
	let output;
	try {
		output = await execFileUtf8(executable, args);
	} catch (error) {
		if (error.code === "ENOENT") throw new Error(`Git CLI is required for ${history} history, but "${executable}" was not found`, { cause: error });
		throw new Error(`Git CLI could not read ${history} history`, { cause: error });
	}
	const records = output.split("\0");
	const timestamps = [];
	for (let index = 1; index + 1 < records.length; index += 2) {
		const timestamp = Number(records[index].trim());
		if (records[index + 1].trim() && Number.isSafeInteger(timestamp) && timestamp > 0) timestamps.push(timestamp);
	}
	const now = (0, moment.default)();
	return {
		created: timestamps.length > 0 ? (0, moment.default)(timestamps.at(-1) * 1e3) : now.clone(),
		updated: timestamps.length > 0 ? (0, moment.default)(timestamps[0] * 1e3) : now.clone()
	};
}
function execFileUtf8(executable, args) {
	return new Promise((resolve, reject) => {
		(0, node_child_process.execFile)(executable, args, {
			encoding: "utf8",
			env: {
				...process.env,
				GIT_OPTIONAL_LOCKS: "0"
			},
			maxBuffer: 1048576,
			windowsHide: true
		}, (error, stdout) => {
			if (error) reject(error);
			else resolve(stdout);
		});
	});
}
async function commitExists(repoDir, commitOid) {
	try {
		await isomorphic_git.default.readCommit({
			fs: node_fs.default,
			dir: repoDir,
			oid: commitOid
		});
		return true;
	} catch (error) {
		if (error instanceof isomorphic_git.Errors.NotFoundError) return false;
		throw error;
	}
}
async function blobOidAt(repoDir, commitOid, filePath) {
	try {
		return (await isomorphic_git.default.readBlob({
			fs: node_fs.default,
			dir: repoDir,
			oid: commitOid,
			filepath: filePath
		})).oid;
	} catch (error) {
		if (error instanceof isomorphic_git.Errors.NotFoundError) return null;
		throw error;
	}
}
async function uniquePathForBlob(repoDir, commitOid, blobOid) {
	let match = null;
	for (const candidate of await isomorphic_git.default.listFiles({
		fs: node_fs.default,
		dir: repoDir,
		ref: commitOid
	})) {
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
		const filePath = node_path.default.resolve(runtime.config.source_dir, data.source);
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
if (typeof hexo !== "undefined") registerDateFromGit(hexo);

exports.datesFromGit = datesFromGit;
exports.inspectGitLayout = inspectGitLayout;
exports.registerDateFromGit = registerDateFromGit;