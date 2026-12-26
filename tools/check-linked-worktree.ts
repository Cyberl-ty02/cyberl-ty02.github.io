import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { inspectGitLayout } from "../plugins/date-from-git.ts";
import { runtimeArtifacts } from "./runtime-artifacts.ts";
import { redirect, verifyRedirect } from "./search-contract.ts";
import { globFiles, isMainModule, readText, sha256File, which } from "./runtime-io.ts";

export interface ArticleSnapshot {
  path: string;
  dates: string[];
}

export interface BuildSnapshot {
  articles: ArticleSnapshot[];
  artifacts: Array<{ path: string; sha256: string }>;
}

interface RunOptions {
  allowFailure?: boolean;
  quiet?: boolean;
}

export interface CommandResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export type CommandRunner = (
  command: string,
  args: string[],
  cwd: string,
  options?: RunOptions,
) => CommandResult;

function resolveWindowsPnpmScript(executable: string): string | null {
  if (process.platform !== "win32" || path.basename(executable).toLowerCase() !== "pnpm.cmd") {
    return null;
  }
  const script = path.resolve(path.dirname(executable), "node_modules", "pnpm", "bin", "pnpm.cjs");
  try {
    return fs.statSync(script).isFile() ? script : null;
  } catch {
    return null;
  }
}

export const runCommand: CommandRunner = (
  command,
  args,
  cwd,
  options = {},
) => {
  const executable = which(command);
  if (executable === null) throw new Error(`Command not found: ${command}`);
  const captureOutput = options.quiet === true;
  const pnpmScript = resolveWindowsPnpmScript(executable);
  if (process.platform === "win32" && /\.(?:cmd|bat)$/iu.test(executable) && pnpmScript === null) {
    throw new Error(`Windows batch command is not supported without a shell: ${path.basename(executable)}`);
  }
  const result = spawnSync(
    pnpmScript === null ? executable : process.execPath,
    pnpmScript === null ? args : [pnpmScript, ...args],
    {
      cwd,
      env: process.env,
      encoding: "utf8",
      stdio: captureOutput
        ? ["ignore", "pipe", "pipe"]
        : ["ignore", "inherit", "inherit"],
      windowsHide: true,
      ...(captureOutput ? { maxBuffer: 16 * 1024 * 1024 } : {}),
    },
  );
  const stdout = captureOutput ? result.stdout ?? "" : "";
  const stderr = captureOutput ? result.stderr ?? "" : "";
  const exitCode = result.status ?? 1;
  if (!options.allowFailure && exitCode !== 0) {
    throw new Error(`${command} ${args[0] ?? ""} failed with exit code ${exitCode}`);
  }
  return { exitCode, stdout, stderr };
};

function captureGit(
  cwd: string,
  args: string[],
  runner: CommandRunner = runCommand,
): string {
  const result = runner("git", args, cwd, { quiet: true });
  return (result.stdout?.toString() ?? "").trim();
}

function normalizePath(value: string): string {
  return value.split(path.sep).join("/");
}

function errorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("code" in error)) return undefined;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : undefined;
}

function comparableResolvedPath(value: string): string {
  const resolved = path.resolve(value);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function isStrictlyInside(parent: string, target: string): boolean {
  const relative = path.relative(
    comparableResolvedPath(parent),
    comparableResolvedPath(target),
  );
  return Boolean(relative) &&
    relative !== ".." &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative);
}

function canonicalPathForComparison(value: string): string {
  const resolved = path.resolve(value);
  let current = resolved;
  const missing: string[] = [];
  for (;;) {
    try {
      const canonical = fs.realpathSync(current);
      const combined = missing.length > 0
        ? path.join(canonical, ...missing.toReversed())
        : canonical;
      return process.platform === "win32" ? combined.toLowerCase() : combined;
    } catch (error) {
      if (errorCode(error) !== "ENOENT") throw error;
      const parent = path.dirname(current);
      if (parent === current) {
        return process.platform === "win32" ? resolved.toLowerCase() : resolved;
      }
      missing.push(path.basename(current));
      current = parent;
    }
  }
}

function assertControlledPath(controlledRoot: string, target: string): void {
  const root = path.resolve(controlledRoot);
  const resolvedTarget = path.resolve(target);
  if (!isStrictlyInside(root, resolvedTarget)) {
    throw new Error("The temporary worktree path is outside its controlled directory");
  }

  let rootStat: fs.Stats;
  try {
    rootStat = fs.lstatSync(root);
  } catch (error) {
    if (errorCode(error) === "ENOENT") {
      throw new Error("The controlled worktree directory does not exist");
    }
    throw error;
  }
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) {
    throw new Error("The controlled worktree directory must be a real directory");
  }
  const realRoot = fs.realpathSync(root);

  try {
    const targetStat = fs.lstatSync(resolvedTarget);
    if (targetStat.isSymbolicLink()) {
      throw new Error("The temporary worktree target must not be a symbolic link");
    }
    if (!isStrictlyInside(realRoot, fs.realpathSync(resolvedTarget))) {
      throw new Error("The temporary worktree path resolves outside its controlled directory");
    }
    return;
  } catch (error) {
    if (errorCode(error) !== "ENOENT") throw error;
  }

  let ancestor = path.dirname(resolvedTarget);
  while (isStrictlyInside(root, ancestor)) {
    try {
      const stat = fs.lstatSync(ancestor);
      if (stat.isSymbolicLink()) {
        throw new Error("The temporary worktree path must not traverse a symbolic link");
      }
      if (!isStrictlyInside(realRoot, fs.realpathSync(ancestor))) {
        throw new Error("The temporary worktree path resolves outside its controlled directory");
      }
      return;
    } catch (error) {
      if (errorCode(error) !== "ENOENT") throw error;
    }
    ancestor = path.dirname(ancestor);
  }
}

export function registeredWorktrees(
  repository: string,
  runner: CommandRunner = runCommand,
): string[] {
  return captureGit(repository, ["worktree", "list", "--porcelain"], runner)
    .split(/\r?\n/u)
    .filter((line) => line.startsWith("worktree "))
    .map((line) => line.slice("worktree ".length));
}

function isWorktreeRegistered(
  repository: string,
  target: string,
  runner: CommandRunner = runCommand,
): boolean {
  const normalizedTarget = canonicalPathForComparison(target);
  return registeredWorktrees(repository, runner).some(
    (worktree) => canonicalPathForComparison(worktree) === normalizedTarget,
  );
}

export function cleanupManagedWorktree(
  repository: string,
  controlledRoot: string,
  target: string,
  runner: CommandRunner = runCommand,
): void {
  assertControlledPath(controlledRoot, target);

  if (isWorktreeRegistered(repository, target, runner)) {
    const removal = runner(
      "git",
      ["worktree", "remove", "--force", target],
      repository,
      { allowFailure: true, quiet: true },
    );
    if (removal.exitCode !== 0) {
      throw new Error(
        `Git could not remove the managed worktree (exit ${removal.exitCode})`,
      );
    }
  } else if (fs.existsSync(target)) {
    fs.rmSync(target, {
      force: true,
      maxRetries: 3,
      recursive: true,
      retryDelay: 100,
    });
  }

  if (isWorktreeRegistered(repository, target, runner)) {
    throw new Error("The temporary linked worktree remained registered after cleanup");
  }
  if (fs.existsSync(target)) {
    throw new Error("The temporary linked worktree directory remained after cleanup");
  }
}

export function addManagedWorktree(
  repository: string,
  controlledRoot: string,
  target: string,
  revision: string,
  runner: CommandRunner = runCommand,
): void {
  assertControlledPath(controlledRoot, target);
  try {
    runner(
      "git",
      ["worktree", "add", "--detach", target, revision],
      repository,
    );
  } catch (addError) {
    try {
      cleanupManagedWorktree(repository, controlledRoot, target, runner);
    } catch (cleanupError) {
      throw new AggregateError(
        [addError, cleanupError],
        "Worktree creation failed and its partial state could not be cleaned safely",
      );
    }
    throw addError;
  }
}

export async function withManagedWorktree<T>(
  repository: string,
  controlledRoot: string,
  target: string,
  revision: string,
  task: () => Promise<T>,
  runner: CommandRunner = runCommand,
): Promise<T> {
  addManagedWorktree(repository, controlledRoot, target, revision, runner);
  let taskError: unknown;

  try {
    return await task();
  } catch (error) {
    taskError = error;
    throw error;
  } finally {
    try {
      cleanupManagedWorktree(repository, controlledRoot, target, runner);
    } catch (cleanupError) {
      if (taskError) {
        throw new AggregateError(
          [taskError, cleanupError],
          "The contract failed and its managed worktree could not be cleaned safely",
        );
      }
      throw cleanupError;
    }
  }
}

async function sha256(filePath: string): Promise<string> {
  return sha256File(filePath);
}

function validateArticles(articles: ArticleSnapshot[], label: string): void {
  if (articles.length === 0) {
    throw new Error(`${label} produced no article pages`);
  }
  if (new Set(articles.map((article) => article.path)).size !== articles.length) {
    throw new Error(`${label} produced duplicate article paths`);
  }
  if (articles.some(({ dates }) => dates.length === 0)) {
    throw new Error(`${label} contains an article without a rendered date`);
  }
}

export function compareSnapshots(normal: BuildSnapshot, linked: BuildSnapshot): void {
  validateArticles(normal.articles, "Normal checkout");
  validateArticles(linked.articles, "Linked worktree");

  if (normal.articles.length !== linked.articles.length) {
    throw new Error(
      `Article count differs: normal=${normal.articles.length}, ` +
        `linked=${linked.articles.length}`,
    );
  }
  if (JSON.stringify(normal.articles) !== JSON.stringify(linked.articles)) {
    throw new Error(
      "Normal checkout and linked worktree produced different article paths or dates",
    );
  }
  if (JSON.stringify(normal.artifacts) !== JSON.stringify(linked.artifacts)) {
    throw new Error(
      "Normal checkout and linked worktree produced different runtime artifacts",
    );
  }
}

async function snapshotBuild(root: string): Promise<BuildSnapshot> {
  await verifyRedirect(root);
  const articles: ArticleSnapshot[] = [];
  for (const relativePath of await globFiles("posts/**/index.html", path.join(root, "public"))) {
    const normalizedPath = normalizePath(relativePath);
    if (normalizedPath === redirect) continue;
    const html = await readText(path.join(root, "public", relativePath));
    const dates = [...html.matchAll(/<time[^>]+datetime="([^"]+)"/gu)].map(
      (match) => match[1]!,
    );
    articles.push({ path: `/${normalizedPath}`, dates });
  }
  articles.sort((left, right) => left.path.localeCompare(right.path));
  validateArticles(articles, "Build");

  const artifacts = await Promise.all(
    runtimeArtifacts.map(async ({ output }) => ({
      path: normalizePath(output),
      sha256: await sha256(path.join(root, output)),
    })),
  );
  artifacts.sort((left, right) => left.path.localeCompare(right.path));

  return { articles, artifacts };
}

function removeGeneratedDirectories(root: string): void {
  for (const entry of ["node_modules", "public", "db.json"]) {
    fs.rmSync(path.join(root, entry), {
      force: true,
      maxRetries: 3,
      recursive: true,
      retryDelay: 100,
    });
  }
}

async function main(): Promise<void> {
  const repository = process.cwd();
  const temporaryBase = fs.realpathSync(process.env.RUNNER_TEMP ?? os.tmpdir());
  let temporaryRoot: string | null = null;
  let repositoryIsNormal = false;

  try {
    temporaryRoot = fs.mkdtempSync(
      path.join(temporaryBase, "cyberl-linked-worktree-"),
    );
    const worktreePath = path.join(temporaryRoot, "detached checkout with spaces");
    const normalLayout = inspectGitLayout(repository);
    if (normalLayout.kind !== "directory") {
      throw new Error("The contract must start from a normal Git checkout");
    }
    repositoryIsNormal = true;

    const normalHead = captureGit(repository, ["rev-parse", "HEAD"]);
    const normalSnapshot = await snapshotBuild(repository);

    await withManagedWorktree(
      repository,
      temporaryRoot,
      worktreePath,
      normalHead,
      async () => {
        const linkedLayout = inspectGitLayout(worktreePath);
        if (linkedLayout.kind !== "git-file") {
          throw new Error("The temporary checkout is not a linked worktree");
        }
        if (linkedLayout.gitDir === linkedLayout.commonDir) {
          throw new Error("The linked worktree does not expose a separate commondir");
        }
        if (!fs.existsSync(path.join(linkedLayout.gitDir, "commondir"))) {
          throw new Error("The linked worktree private gitdir has no commondir file");
        }
        if (!fs.existsSync(path.join(linkedLayout.commonDir, "objects"))) {
          throw new Error("The linked worktree common object directory is unavailable");
        }

        const linkedHead = captureGit(worktreePath, ["rev-parse", "HEAD"]);
        if (linkedHead !== normalHead) {
          throw new Error("The linked worktree is not testing the current commit");
        }
        const symbolicRef = runCommand(
          "git",
          ["symbolic-ref", "-q", "HEAD"],
          worktreePath,
          { allowFailure: true, quiet: true },
        );
        if (symbolicRef.exitCode === 0) {
          throw new Error("The linked worktree must use detached HEAD");
        }

        runCommand("pnpm", ["install", "--frozen-lockfile", "--ignore-scripts"], worktreePath);
        runCommand("pnpm", ["run", "build"], worktreePath);

        const linkedSnapshot = await snapshotBuild(worktreePath);
        compareSnapshots(normalSnapshot, linkedSnapshot);

        const linkedStatus = captureGit(worktreePath, ["status", "--porcelain"]);
        if (linkedStatus) {
          throw new Error(
            "The linked worktree build changed tracked or untracked project files",
          );
        }

        removeGeneratedDirectories(worktreePath);
      },
    );

    console.log(
      `Linked-worktree contract passed: ${normalSnapshot.articles.length} articles and ` +
        `${normalSnapshot.artifacts.length} runtime artifacts are identical.`,
    );
  } finally {
    if (temporaryRoot !== null) {
      const worktreePath = path.join(temporaryRoot, "detached checkout with spaces");
      if (repositoryIsNormal && isWorktreeRegistered(repository, worktreePath)) {
        throw new Error(
          "Refusing to remove the controlled directory while its worktree is registered",
        );
      }
      if (!isStrictlyInside(temporaryBase, temporaryRoot)) {
        throw new Error("Refusing to remove a directory outside the temporary base");
      }
      const stat = fs.lstatSync(temporaryRoot);
      if (!stat.isDirectory() || stat.isSymbolicLink()) {
        throw new Error("Refusing to remove a non-directory temporary root");
      }
      fs.rmSync(temporaryRoot, {
        force: true,
        maxRetries: 3,
        recursive: true,
        retryDelay: 100,
      });
    }
  }
}

if (isMainModule(import.meta.url)) await main();
