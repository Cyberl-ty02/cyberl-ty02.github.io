import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import git from "isomorphic-git";
import moment from "moment";

import {
  datesFromGit,
  inspectGitLayout,
  registerDateFromGit,
} from "../plugins/date-from-git.ts";

import { spawnSync } from "node:child_process";
const temporaryDirectories = new Set<string>();
const createdAt = 1_700_000_000;
const updatedAt = 1_710_000_000;
const unrelatedAt = 1_720_000_000;
const author = {
  name: "Compatibility Test",
  email: "test@example.invalid",
  timezoneOffset: 0,
};

function temporaryDirectory(prefix: string): string {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  temporaryDirectories.add(directory);
  return directory;
}

async function createCommit(
  dir: string,
  filepath: string,
  contents: string,
  message: string,
  timestamp: number,
): Promise<string> {
  const absolutePath = path.join(dir, filepath);
  fs.mkdirSync(path.dirname(absolutePath), { recursive: true });
  fs.writeFileSync(absolutePath, contents, "utf8");
  await git.add({ fs, dir, filepath });
  return git.commit({
    fs,
    dir,
    message,
    author: { ...author, timestamp },
  });
}

function runGit(
  cwd: string,
  args: string[],
  timestamp?: number,
): ReturnType<typeof spawnSync> {
  const dateEnvironment = timestamp
    ? {
        GIT_AUTHOR_DATE: `@${timestamp} +0000`,
        GIT_COMMITTER_DATE: `@${timestamp} +0000`,
      }
    : {};
  const result = spawnSync("git", args, {
    cwd,
    env: { ...process.env, ...dateEnvironment, GIT_OPTIONAL_LOCKS: "0" },
    encoding: "utf8",
  });
  if (result.status !== 0) {
    throw new Error(
      `git ${args[0] ?? ""} failed: ${result.stderr.toString().trim()}`,
    );
  }
  return result;
}

describe("date-from-git compatibility layer", () => {
  test("keeps creation time across a rename and updates modification time", async () => {
    const repoDir = temporaryDirectory("blog-date-filter-");
    const originalPath = "source/_posts/example.md";
    const renamedPath = "source/_posts/renamed.md";
    await git.init({ fs, dir: repoDir, defaultBranch: "main" });

    await createCommit(repoDir, originalPath, "first\n", "create post", createdAt);
    fs.renameSync(path.join(repoDir, originalPath), path.join(repoDir, renamedPath));
    await git.remove({ fs, dir: repoDir, filepath: originalPath });
    await git.add({ fs, dir: repoDir, filepath: renamedPath });
    await git.commit({
      fs,
      dir: repoDir,
      message: "rename post",
      author: { ...author, timestamp: updatedAt },
    });

    const dates = await datesFromGit(repoDir, path.join(repoDir, renamedPath));
    assert.strictEqual(dates.created.valueOf(), createdAt * 1000);
    assert.strictEqual(dates.updated.valueOf(), updatedAt * 1000);
  });

  test("stops safely when a shallow checkout does not contain the parent commit", async () => {
    const shallowDir = temporaryDirectory("blog-date-shallow-");
    const filepath = "source/_posts/shallow.md";
    await git.init({ fs, dir: shallowDir, defaultBranch: "main" });
    const parentOid = await createCommit(
      shallowDir,
      filepath,
      "first\n",
      "create shallow post",
      createdAt,
    );
    await createCommit(
      shallowDir,
      filepath,
      "second\n",
      "update shallow post",
      updatedAt,
    );

    fs.rmSync(
      path.join(shallowDir, ".git", "objects", parentOid.slice(0, 2), parentOid.slice(2)),
    );

    const dates = await datesFromGit(shallowDir, path.join(shallowDir, filepath));
    assert.strictEqual(dates.created.valueOf(), updatedAt * 1000);
    assert.strictEqual(dates.updated.valueOf(), updatedAt * 1000);
  });

  test("matches a normal repository from a detached linked worktree with spaces", async () => {
    const root = temporaryDirectory("blog linked worktree ");
    const mainDir = path.join(root, "main clone");
    const linkedDir = path.join(root, "linked worktree");
    const originalPath = "source/_posts/with spaces/original.md";
    const renamedPath = "source/_posts/with spaces/renamed.md";

    fs.mkdirSync(mainDir, { recursive: true });
    runGit(mainDir, ["init", "--initial-branch=main"]);
    runGit(mainDir, ["config", "user.name", author.name]);
    runGit(mainDir, ["config", "user.email", author.email]);

    const original = path.join(mainDir, originalPath);
    fs.mkdirSync(path.dirname(original), { recursive: true });
    fs.writeFileSync(original, "first\n", "utf8");
    runGit(mainDir, ["add", "--", originalPath]);
    runGit(mainDir, ["commit", "-m", "create post"], createdAt);

    fs.renameSync(original, path.join(mainDir, renamedPath));
    runGit(mainDir, ["add", "-A"]);
    runGit(mainDir, ["commit", "-m", "rename post"], updatedAt);

    fs.writeFileSync(path.join(mainDir, "unrelated.txt"), "unrelated\n", "utf8");
    runGit(mainDir, ["add", "--", "unrelated.txt"]);
    runGit(mainDir, ["commit", "-m", "unrelated change"], unrelatedAt);
    runGit(mainDir, ["worktree", "add", "--detach", linkedDir, "HEAD"]);

    try {
      const layout = inspectGitLayout(linkedDir);
      assert.strictEqual(layout.kind, "git-file");
      assert.notStrictEqual(layout.gitDir, layout.commonDir);
      assert.strictEqual(fs.existsSync(path.join(layout.commonDir, "objects")), true);
      assert.strictEqual(fs.existsSync(path.join(layout.gitDir, "commondir")), true);

      const normalDates = await datesFromGit(mainDir, path.join(mainDir, renamedPath));
      const linkedDates = await datesFromGit(linkedDir, path.join(linkedDir, renamedPath));
      assert.strictEqual(linkedDates.created.valueOf(), createdAt * 1000);
      assert.strictEqual(linkedDates.updated.valueOf(), updatedAt * 1000);
      assert.strictEqual(linkedDates.created.valueOf(), normalDates.created.valueOf());
      assert.strictEqual(linkedDates.updated.valueOf(), normalDates.updated.valueOf());

      await assert.rejects(datesFromGit(linkedDir, path.join(linkedDir, renamedPath), {
          gitExecutable: "git-command-that-does-not-exist-phase5c",
        }), { message: /Git CLI is required for linked worktree history/u });
    } finally {
      runGit(mainDir, ["worktree", "remove", "--force", linkedDir]);
    }
  });

  test("keeps branch article dates through a merge in normal and linked checkouts", async () => {
    const root = temporaryDirectory("blog merge history ");
    const mainDir = path.join(root, "main clone");
    const linkedDir = path.join(root, "linked worktree");
    const filepath = "source/_posts/new branch article.md";
    const mergedAt = unrelatedAt + 1000;

    fs.mkdirSync(mainDir, { recursive: true });
    runGit(mainDir, ["init", "--initial-branch=main"]);
    runGit(mainDir, ["config", "user.name", author.name]);
    runGit(mainDir, ["config", "user.email", author.email]);
    await createCommit(mainDir, "README.md", "base\n", "initialize", createdAt - 1000);
    runGit(mainDir, ["switch", "-c", "article"]);
    await createCommit(mainDir, filepath, "first\n", "create article", createdAt);
    await createCommit(mainDir, filepath, "second\n", "update article", updatedAt);
    runGit(mainDir, ["switch", "main"]);
    await createCommit(mainDir, "README.md", "unrelated\n", "update main", unrelatedAt);
    runGit(mainDir, ["merge", "--no-ff", "article", "-m", "merge article"], mergedAt);
    runGit(mainDir, ["worktree", "add", "--detach", linkedDir, "HEAD"]);

    try {
      for (const checkout of [mainDir, linkedDir]) {
        const dates = await datesFromGit(checkout, path.join(checkout, filepath));
        assert.strictEqual(dates.created.valueOf(), createdAt * 1000);
        assert.strictEqual(dates.updated.valueOf(), updatedAt * 1000);
      }
      await assert.rejects(datesFromGit(mainDir, path.join(mainDir, filepath), {
        gitExecutable: "git-command-that-does-not-exist-merge-test",
      }), { message: /Git CLI is required for merge history/u });
    } finally {
      runGit(mainDir, ["worktree", "remove", "--force", linkedDir]);
    }
  });

  test("counts a merge resolution that changes the article as an update", async () => {
    const root = temporaryDirectory("blog merge resolution ");
    const mainDir = path.join(root, "main clone");
    const linkedDir = path.join(root, "linked worktree");
    const filepath = "source/_posts/resolved.md";
    const mergedAt = unrelatedAt + 1000;

    fs.mkdirSync(mainDir, { recursive: true });
    runGit(mainDir, ["init", "--initial-branch=main"]);
    await createCommit(mainDir, filepath, "base\n", "create article", createdAt);
    runGit(mainDir, ["switch", "-c", "article"]);
    const topic = await createCommit(mainDir, filepath, "topic\n", "edit topic", updatedAt);
    runGit(mainDir, ["switch", "main"]);
    const main = await createCommit(mainDir, filepath, "main\n", "edit main", unrelatedAt);
    fs.writeFileSync(path.join(mainDir, filepath), "resolved\n", "utf8");
    await git.add({ fs, dir: mainDir, filepath });
    await git.commit({
      fs,
      dir: mainDir,
      message: "resolve article merge",
      parent: [main, topic],
      author: { ...author, timestamp: mergedAt },
    });
    runGit(mainDir, ["worktree", "add", "--detach", linkedDir, "HEAD"]);

    try {
      for (const checkout of [mainDir, linkedDir]) {
        const dates = await datesFromGit(checkout, path.join(checkout, filepath));
        assert.strictEqual(dates.created.valueOf(), createdAt * 1000);
        assert.strictEqual(dates.updated.valueOf(), mergedAt * 1000);
      }
    } finally {
      runGit(mainDir, ["worktree", "remove", "--force", linkedDir]);
    }
  });

  test("preserves explicit Front Matter dates without reading Git history", async () => {
    let handler:
      | ((data: {
          date: moment.Moment;
          raw: string;
          source: string;
          updated: moment.Moment;
        }) => unknown)
      | undefined;
    const runtime = {
      base_dir: path.join(os.tmpdir(), "repository-that-does-not-exist"),
      config: { source_dir: path.join(os.tmpdir(), "source-that-does-not-exist") },
      extend: {
        filter: {
          register: (
            _name: "before_post_render",
            callback: NonNullable<typeof handler>,
          ) => {
            handler = callback;
          },
        },
      },
      log: { info: () => undefined },
    };
    registerDateFromGit(runtime);

    const originalDate = moment("2020-01-02T03:04:05Z");
    const originalUpdated = moment("2021-02-03T04:05:06Z");
    const data = {
      date: originalDate,
      updated: originalUpdated,
      source: "explicit.md",
      raw: "---\ndate: 2020-01-02 03:04:05\nupdated: 2021-02-03 04:05:06\n---\ntext\n",
    };

    await handler!(data);
    assert.strictEqual(data.date, originalDate);
    assert.strictEqual(data.updated, originalUpdated);
  });

  test("falls back to Git for invalid dates while preserving supported date strings", async () => {
    const repoDir = temporaryDirectory("blog-date-metadata-");
    const filepath = "source/_posts/date-metadata.md";
    await git.init({ fs, dir: repoDir, defaultBranch: "main" });
    await createCommit(repoDir, filepath, "first\n", "create post", createdAt);
    await createCommit(repoDir, filepath, "second\n", "update post", updatedAt);

    let handler:
      | ((data: {
          date: moment.Moment;
          raw: string;
          source: string;
          updated: moment.Moment;
        }) => unknown)
      | undefined;
    registerDateFromGit({
      base_dir: repoDir,
      config: { source_dir: path.join(repoDir, "source") },
      extend: {
        filter: {
          register: (
            _name: "before_post_render",
            callback: NonNullable<typeof handler>,
          ) => {
            handler = callback;
          },
        },
      },
      log: { info: () => undefined },
    });

    const fallback = {
      date: moment("2000-01-01T00:00:00Z"),
      updated: moment("2000-01-02T00:00:00Z"),
      source: "_posts/date-metadata.md",
      raw: '---\ndate: "not-a-date"\nupdated: {year: 2020}\n---\ntext\n',
    };
    if (!handler) throw new Error("Missing before_post_render handler");
    await handler(fallback);
    assert.strictEqual(fallback.date.valueOf(), createdAt * 1000);
    assert.strictEqual(fallback.updated.valueOf(), updatedAt * 1000);

    const originalDate = moment("2020-01-02T03:04:05Z");
    const originalUpdated = moment("2021-02-03T04:05:06Z");
    const preserved = {
      date: originalDate,
      updated: originalUpdated,
      source: "_posts/date-metadata.md",
      raw: '---\ndate: "2020-01-02 03:04:05"\nupdated: "2021-02-03T04:05:06Z"\n---\ntext\n',
    };
    await handler(preserved);
    assert.strictEqual(preserved.date, originalDate);
    assert.strictEqual(preserved.updated, originalUpdated);
  });
});

after(() => {
  for (const directory of temporaryDirectories) {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
