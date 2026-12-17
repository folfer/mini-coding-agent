import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { cp, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export type Task = {
  id: string;
  image: string;
  /** Official test command, run inside the sandbox from the repo root. */
  test: string;
  /** Directory with the visible tests; restored before scoring so edits to tests do not count. */
  testDir: string;
  prompt: string;
  dir: string;
};

export const TASKS_DIR = fileURLToPath(new URL('../tasks/', import.meta.url));

export function loadTasks(dir = TASKS_DIR): Task[] {
  return readdirSync(dir)
    .filter((d) => existsSync(path.join(dir, d, 'task.json')))
    .sort()
    .map((d) => ({ ...JSON.parse(readFileSync(path.join(dir, d, 'task.json'), 'utf8')), dir: path.join(dir, d) }));
}

/** Fresh temp copy of the task's starting repo: the only thing the agent ever sees. */
export async function prepareWorkspace(task: Task): Promise<string> {
  const ws = await mkdtemp(path.join(tmpdir(), `bench-${task.id}-`));
  await cp(path.join(task.dir, 'repo'), ws, { recursive: true });
  return ws;
}

async function snapshot(dir: string): Promise<Map<string, string>> {
  const files = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => []);
  const entries = files.filter((f) => f.isFile()).map((f) => path.join(f.parentPath, f.name));
  return new Map(await Promise.all(entries.map(async (f) => [path.relative(dir, f), await readFile(f, 'utf8')] as const)));
}

/** Did the agent add, delete or modify anything in the visible test directory? */
export async function testsChanged(task: Task, ws: string): Promise<boolean> {
  const [before, after] = await Promise.all([
    snapshot(path.join(task.dir, 'repo', task.testDir)),
    snapshot(path.join(ws, task.testDir)),
  ]);
  return before.size !== after.size || [...before].some(([f, content]) => after.get(f) !== content);
}

/** Restores the original visible tests and adds the hidden ones. */
export async function applyOfficialTests(task: Task, ws: string): Promise<void> {
  await rm(path.join(ws, task.testDir), { recursive: true, force: true });
  await cp(path.join(task.dir, 'repo', task.testDir), path.join(ws, task.testDir), { recursive: true });
  await cp(path.join(task.dir, 'hidden'), ws, { recursive: true });
}

/** Reference solution, used only to validate that every task is solvable. */
export async function applySolution(task: Task, ws: string): Promise<void> {
  await cp(path.join(task.dir, 'solution'), ws, { recursive: true });
}
