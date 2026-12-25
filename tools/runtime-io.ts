import { createHash } from "node:crypto";
import { accessSync, constants, realpathSync } from "node:fs";
import { access, glob as fsGlob, readFile, writeFile } from "node:fs/promises";
import { delimiter, join, relative, resolve, sep } from "node:path";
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

export function which(command: string): string | null {
  const extensions = process.platform === "win32"
    ? (process.env.PATHEXT ?? ".EXE;.CMD;.BAT;.COM").split(";").filter(Boolean)
    : [""];
  for (const directory of (process.env.PATH ?? "").split(delimiter)) {
    if (!directory) continue;
    for (const extension of extensions) {
      const candidate = join(directory, command + extension);
      try {
        accessSync(candidate, process.platform === "win32" ? constants.F_OK : constants.X_OK);
        return candidate;
      } catch {
        // Try the next candidate.
      }
    }
  }
  return null;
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
