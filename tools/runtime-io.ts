import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { accessSync, constants, realpathSync, statSync } from "node:fs";
import { access, glob as fsGlob, readFile, writeFile } from "node:fs/promises";
import { delimiter, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import type { PathLike } from "node:fs";
import { fileURLToPath } from "node:url";

export async function readText(filePath: PathLike | URL): Promise<string> {
  return readFile(filePath, "utf8");
}

export async function readBytes(filePath: PathLike | URL): Promise<Buffer> {
  return readFile(filePath);
}

export async function readJson<T>(filePath: PathLike | URL): Promise<T> {
  return JSON.parse(await readText(filePath)) as T;
}

export async function writeText(filePath: PathLike | URL, data: string | Uint8Array): Promise<void> {
  await writeFile(filePath, data);
}

export async function fileExists(filePath: PathLike | URL): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw error;
  }
}

export async function globFiles(pattern: string, cwd: string = process.cwd()): Promise<string[]> {
  const base = resolve(cwd);
  const files: string[] = [];
  for await (const entry of fsGlob(pattern, { cwd: base, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const entryPath = join(entry.parentPath, entry.name);
    files.push(relative(base, entryPath).split(sep).join("/"));
  }
  return files.sort((left, right) => left.localeCompare(right));
}

export async function sha256File(filePath: PathLike | URL): Promise<string> {
  const contents = await readFile(filePath);
  return createHash("sha256").update(contents).digest("hex");
}

function isExecutableFile(candidate: string): boolean {
  try {
    if (!statSync(candidate).isFile()) return false;
    accessSync(candidate, process.platform === "win32" ? constants.F_OK : constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function executableCandidates(base: string): string[] {
  if (process.platform !== "win32" || extname(base) !== "") return [base];
  const extensions = (process.env.PATHEXT ?? ".COM;.EXE;.BAT;.CMD")
    .split(";")
    .filter(Boolean);
  return extensions.map((extension) => base + extension);
}

export function which(command: string): string | null {
  if (!command) return null;
  if (isAbsolute(command) || command.includes("/") || command.includes("\\")) {
    return executableCandidates(command).find(isExecutableFile) ?? null;
  }
  for (const directory of (process.env.PATH ?? "").split(delimiter)) {
    if (!directory) continue;
    const candidate = executableCandidates(join(directory, command)).find(isExecutableFile);
    if (candidate !== undefined) return candidate;
  }
  return null;
}

export function terminateProcessTree(child: ChildProcess): void {
  if (child.pid === undefined) return;
  if (process.platform === "win32") {
    if (child.exitCode === null && child.signalCode === null) {
      spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
        stdio: "ignore",
        windowsHide: true,
      });
    }
  } else {
    // The process-group leader can exit before its children. Keep the group
    // cleanup attempt so detached browser or compiler children do not leak.
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {
      // The process group may already have exited.
    }
  }
  if (child.exitCode === null && child.signalCode === null) {
    try {
      child.kill("SIGKILL");
    } catch {
      // The child may have exited between the state check and termination.
    }
  }
}

export function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, milliseconds));
}

export function isMainModule(moduleUrl: string): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  const modulePath = fileURLToPath(moduleUrl);
  try {
    return realpathSync(entry) === realpathSync(modulePath);
  } catch {
    return resolve(entry) === resolve(modulePath);
  }
}
