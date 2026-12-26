import { describe, test } from "node:test";

import { runCommand } from "../tools/check-linked-worktree.ts";
import { which } from "../tools/runtime-io.ts";
import { expect } from "./expect.ts";

describe("Node runtime command helpers", () => {
  test("resolves absolute executables and reports missing commands", () => {
    const resolved = which(process.execPath);
    expect(resolved).not.toBeNull();
    if (resolved !== null) {
      expect(
        process.platform === "win32"
          ? resolved.toLowerCase() === process.execPath.toLowerCase()
          : resolved === process.execPath,
      ).toBeTrue();
    }
    expect(which("cyberl-command-that-does-not-exist-7d8a40")).toBeNull();
  });

  test("captures quiet output and preserves nonzero exit failures", () => {
    const captured = runCommand(
      process.execPath,
      ["-e", "process.stdout.write('captured')"],
      process.cwd(),
      { quiet: true },
    );
    expect(captured.exitCode).toBe(0);
    expect(captured.stdout).toBe("captured");
    expect(captured.stderr).toBe("");

    const allowed = runCommand(
      process.execPath,
      ["-e", "process.exit(3)"],
      process.cwd(),
      { quiet: true, allowFailure: true },
    );
    expect(allowed.exitCode).toBe(3);
    expect(() =>
      runCommand(
        process.execPath,
        ["-e", "process.exit(3)"],
        process.cwd(),
        { quiet: true },
      )
    ).toThrow("exit code 3");
  });
});
