import { describe, test } from "node:test";

import { runCommand } from "../tools/check-linked-worktree.ts";
import { which } from "../tools/runtime-io.ts";
import assert from "node:assert/strict";

describe("Node runtime command helpers", () => {
  test("resolves absolute executables and reports missing commands", () => {
    const resolved = which(process.execPath);
    assert.notStrictEqual(resolved, null);
    if (resolved !== null) {
      assert.strictEqual(process.platform === "win32"
          ? resolved.toLowerCase() === process.execPath.toLowerCase()
          : resolved === process.execPath, true);
    }
    assert.strictEqual(which("cyberl-command-that-does-not-exist-7d8a40"), null);
  });

  test("captures quiet output and preserves nonzero exit failures", () => {
    const captured = runCommand(
      process.execPath,
      ["-e", "process.stdout.write('captured')"],
      process.cwd(),
      { quiet: true },
    );
    assert.strictEqual(captured.exitCode, 0);
    assert.strictEqual(captured.stdout, "captured");
    assert.strictEqual(captured.stderr, "");

    const allowed = runCommand(
      process.execPath,
      ["-e", "process.exit(3)"],
      process.cwd(),
      { quiet: true, allowFailure: true },
    );
    assert.strictEqual(allowed.exitCode, 3);
    assert.throws(() =>
      runCommand(
        process.execPath,
        ["-e", "process.exit(3)"],
        process.cwd(),
        { quiet: true },
      ), { message: /exit code 3/u });
  });
});
