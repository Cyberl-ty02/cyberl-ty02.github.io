import { afterEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  addManagedWorktree,
  cleanupManagedWorktree,
  compareSnapshots,
  registeredWorktrees,
  withManagedWorktree,
  type BuildSnapshot,
  type CommandRunner,
} from "../tools/check-linked-worktree.ts";

import { spawnSync } from "node:child_process";
const temporaryRoots = new Set<string>();

function git(cwd: string, args: string[]): string {
  const result = spawnSync("git", args, {
    cwd,
    encoding: "utf8",
  });
  if (result.status !== 0) {
    throw new Error(`git ${args[0] ?? ""} failed with exit code ${result.status ?? 1}`);
  }
  return (result.stdout ?? "").trim();
}

function normalized(value: string): string {
  const resolved = path.resolve(value).split(path.sep).join("/");
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function isRegistered(repository: string, target: string): boolean {
  const expected = normalized(target);
  return registeredWorktrees(repository).some(
    (worktree) => normalized(worktree) === expected,
  );
}

function createRepositoryFixture(): {
  root: string;
  repository: string;
  controlledRoot: string;
  sentinel: string;
  revision: string;
} {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "cyberl-worktree-contract-"));
  temporaryRoots.add(root);
  const repository = path.join(root, "repository");
  const controlledRoot = path.join(root, "managed worktrees");
  const sentinel = path.join(root, "unrelated worktree");
  fs.mkdirSync(repository);
  fs.mkdirSync(controlledRoot);

  git(repository, ["init", "--initial-branch=main"]);
  git(repository, ["config", "user.name", "Contract Test"]);
  git(repository, ["config", "user.email", "contract@example.invalid"]);
  fs.writeFileSync(path.join(repository, "fixture.txt"), "fixture\n", "utf8");
  git(repository, ["add", "--", "fixture.txt"]);
  git(repository, ["commit", "-m", "test: initialize fixture"]);
  const revision = git(repository, ["rev-parse", "HEAD"]);
  git(repository, ["worktree", "add", "--detach", sentinel, revision]);

  return { root, repository, controlledRoot, sentinel, revision };
}

function snapshot(articleCount: number): BuildSnapshot {
  return {
    articles: Array.from({ length: articleCount }, (_, index) => ({
      path: `/posts/post-${String(index + 1).padStart(2, "0")}/index.html`,
      dates: [
        `2026-01-${String((index % 28) + 1).padStart(2, "0")}T00:00:00.000Z`,
        `2026-02-${String((index % 28) + 1).padStart(2, "0")}T00:00:00.000Z`,
      ],
    })),
    artifacts: Array.from({ length: 13 }, (_, index) => ({
      path: `source/runtime-${index + 1}.js`,
      sha256: String(index + 1).padStart(64, "0"),
    })),
  };
}

afterEach(() => {
  for (const root of temporaryRoots) {
    if (!fs.existsSync(root)) {
      temporaryRoots.delete(root);
      continue;
    }
    const repository = path.join(root, "repository");
    if (fs.existsSync(repository)) {
      for (const worktree of registeredWorktrees(repository)) {
        if (normalized(worktree) === normalized(repository)) continue;
        git(repository, ["worktree", "remove", "--force", worktree]);
      }
    }
    fs.rmSync(root, { force: true, recursive: true });
    temporaryRoots.delete(root);
  }
});

describe("linked-worktree build contract", () => {
  test("accepts matching dynamic snapshots after the blog grows to 24 articles", () => {
    const normal = snapshot(24);
    const linked = structuredClone(normal);

    assert.doesNotThrow(() => compareSnapshots(normal, linked));
  });

  test("rejects missing, changed, empty, or duplicate article results", () => {
    const normal = snapshot(24);
    const missing = snapshot(23);
    const changedDate = structuredClone(normal);
    changedDate.articles[0]!.dates[1] = "2027-01-01T00:00:00.000Z";
    const duplicate = structuredClone(normal);
    duplicate.articles[1]!.path = duplicate.articles[0]!.path;

    assert.throws(() => compareSnapshots(normal, missing), { message: /Article count differs/u });
    assert.throws(() => compareSnapshots(normal, changedDate), { message: /different article paths or dates/u });
    assert.throws(() => compareSnapshots(normal, { ...normal, articles: [] }), { message: /produced no article pages/u });
    assert.throws(() => compareSnapshots(normal, duplicate), { message: /duplicate article paths/u });
  });

  test("removes only the managed worktree and preserves another registration", () => {
    const fixture = createRepositoryFixture();
    const target = path.join(fixture.controlledRoot, "temporary target");
    addManagedWorktree(
      fixture.repository,
      fixture.controlledRoot,
      target,
      fixture.revision,
    );

    cleanupManagedWorktree(fixture.repository, fixture.controlledRoot, target);

    assert.strictEqual(isRegistered(fixture.repository, target), false);
    assert.strictEqual(fs.existsSync(target), false);
    assert.strictEqual(isRegistered(fixture.repository, fixture.sentinel), true);
    assert.strictEqual(fs.existsSync(fixture.sentinel), true);
    assert.throws(() =>
      cleanupManagedWorktree(
        fixture.repository,
        fixture.controlledRoot,
        fixture.sentinel,
      ), { message: /outside its controlled directory/u });
    assert.strictEqual(isRegistered(fixture.repository, fixture.sentinel), true);
  });

  test("rejects the controlled root, its parent, and missing controlled directories", () => {
    const fixture = createRepositoryFixture();
    for (const target of [
      fixture.controlledRoot,
      path.dirname(fixture.controlledRoot),
      path.join(fixture.controlledRoot, "..", "escape"),
    ]) {
      assert.throws(() =>
        cleanupManagedWorktree(fixture.repository, fixture.controlledRoot, target), { message: /outside its controlled directory/u });
    }

    const missingRoot = path.join(fixture.root, "missing controlled root");
    assert.throws(() =>
      cleanupManagedWorktree(
        fixture.repository,
        missingRoot,
        path.join(missingRoot, "target"),
      ), { message: /does not exist/u });
  });

  test("rejects symbolic link targets and symlink traversal outside the controlled directory", () => {
    const fixture = createRepositoryFixture();
    const outside = path.join(fixture.root, "outside");
    const outsideTarget = path.join(outside, "escape");
    fs.mkdirSync(outsideTarget, { recursive: true });
    const sentinelFile = path.join(outsideTarget, "keep.txt");
    fs.writeFileSync(sentinelFile, "keep\n", "utf8");

    const linkType = process.platform === "win32" ? "junction" : "dir";
    const linkedDirectory = path.join(fixture.controlledRoot, "linked");
    fs.symlinkSync(outside, linkedDirectory, linkType);
    assert.throws(() =>
      cleanupManagedWorktree(
        fixture.repository,
        fixture.controlledRoot,
        path.join(linkedDirectory, "escape"),
      ), /symbolic link|resolves outside/iu);
    assert.throws(() =>
      addManagedWorktree(
        fixture.repository,
        fixture.controlledRoot,
        path.join(linkedDirectory, "new"),
        fixture.revision,
      ), /symbolic link|resolves outside/iu);
    assert.strictEqual(fs.readFileSync(sentinelFile, "utf8"), "keep\n");

    const linkedTarget = path.join(fixture.controlledRoot, "target-link");
    fs.symlinkSync(outside, linkedTarget, linkType);
    assert.throws(() =>
      cleanupManagedWorktree(fixture.repository, fixture.controlledRoot, linkedTarget), { message: /must not be a symbolic link/u });
    assert.strictEqual(fs.readFileSync(sentinelFile, "utf8"), "keep\n");
    assert.strictEqual(isRegistered(fixture.repository, fixture.sentinel), true);
  });

  test("cleans the managed worktree after a contract failure", async () => {
    const fixture = createRepositoryFixture();
    const target = path.join(fixture.controlledRoot, "failing contract");

    await assert.rejects(withManagedWorktree(
        fixture.repository,
        fixture.controlledRoot,
        target,
        fixture.revision,
        async () => compareSnapshots(snapshot(24), snapshot(23)),
      ), { message: /Article count differs/u });

    assert.strictEqual(isRegistered(fixture.repository, target), false);
    assert.strictEqual(fs.existsSync(target), false);
    assert.strictEqual(isRegistered(fixture.repository, fixture.sentinel), true);
  });

  test("cleans partial add failures and reports Git command failures", () => {
    const fixture = createRepositoryFixture();
    const failedTarget = path.join(fixture.controlledRoot, "failed add");
    fs.mkdirSync(failedTarget);

    assert.throws(() =>
      addManagedWorktree(
        fixture.repository,
        fixture.controlledRoot,
        failedTarget,
        "refs/heads/does-not-exist",
      ));
    assert.strictEqual(isRegistered(fixture.repository, failedTarget), false);
    assert.strictEqual(fs.existsSync(failedTarget), false);
    assert.strictEqual(isRegistered(fixture.repository, fixture.sentinel), true);

    const commandFailureTarget = path.join(fixture.controlledRoot, "command failure");
    fs.mkdirSync(commandFailureTarget);
    const failingRunner: CommandRunner = () => {
      throw new Error("synthetic Git failure");
    };
    assert.throws(() =>
      cleanupManagedWorktree(
        fixture.repository,
        fixture.controlledRoot,
        commandFailureTarget,
        failingRunner,
      ), { message: /synthetic Git failure/u });
    assert.strictEqual(fs.existsSync(commandFailureTarget), true);
    cleanupManagedWorktree(
      fixture.repository,
      fixture.controlledRoot,
      commandFailureTarget,
    );
  });
});
