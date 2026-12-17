// Validates the benchmark itself, without Docker or a model: for every task the official tests must FAIL on the
// starting repo and PASS with the reference solution. Runs the test commands on the host (node / python3).
import { execFileSync } from 'node:child_process';
import { rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyOfficialTests, applySolution, loadTasks, prepareWorkspace, type Task, testsChanged } from '../bench/tasks.js';

const tasks = loadTasks();

function runTests(task: Task, cwd: string): boolean {
  const cmd = task.test.replace(/^python /, 'python3 ');
  try {
    execFileSync('sh', ['-c', cmd], { cwd, stdio: 'pipe', timeout: 60_000, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
    return true;
  } catch {
    return false;
  }
}

describe('benchmark tasks', () => {
  it('has 10 tasks with the expected shape', () => {
    expect(tasks).toHaveLength(10);
    for (const t of tasks) expect(t).toMatchObject({ id: expect.any(String), image: expect.any(String), prompt: expect.any(String) });
  });

  it.each(tasks.map((t) => [t.id, t] as const))('%s: fails as given, passes with the reference solution', async (_id, task) => {
    const broken = await prepareWorkspace(task);
    const solved = await prepareWorkspace(task);
    try {
      await applyOfficialTests(task, broken);
      expect(runTests(task, broken)).toBe(false);

      await applySolution(task, solved);
      await applyOfficialTests(task, solved);
      expect(runTests(task, solved)).toBe(true);
    } finally {
      await rm(broken, { recursive: true, force: true });
      await rm(solved, { recursive: true, force: true });
    }
  });

  it('detects an agent editing the visible tests', async () => {
    const task = tasks[0]!;
    const ws = await prepareWorkspace(task);
    try {
      expect(await testsChanged(task, ws)).toBe(false);
      await applySolution(task, ws); // source changes only
      expect(await testsChanged(task, ws)).toBe(false);
      await writeFile(path.join(ws, task.testDir, 'extra.test.ts'), '// weakened\n');
      expect(await testsChanged(task, ws)).toBe(true);
    } finally {
      await rm(ws, { recursive: true, force: true });
    }
  });
});
