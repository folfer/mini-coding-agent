import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { dockerExecArgs, dockerRunArgs, type Sandbox, truncate } from '../src/sandbox.js';
import { createTools, safePath } from '../src/tools.js';

let ws: string;
let outside: string;
const calls: string[] = [];
const fakeSandbox: Sandbox = {
  exec: async (command) => {
    calls.push(command);
    return { exitCode: 0, output: 'ok', timedOut: false };
  },
};
const opts = { toolCallId: 't', messages: [] } as never;

beforeEach(async () => {
  ws = await mkdtemp(path.join(tmpdir(), 'ws-'));
  outside = await mkdtemp(path.join(tmpdir(), 'outside-'));
  await mkdir(path.join(ws, 'src'));
  await writeFile(path.join(ws, 'src', 'a.ts'), 'export const a = 1;\n');
  await writeFile(path.join(outside, 'secret.txt'), 'secret');
  calls.length = 0;
});
afterEach(async () => {
  await rm(ws, { recursive: true, force: true });
  await rm(outside, { recursive: true, force: true });
});

describe('workspace path guard', () => {
  it('accepts relative and /workspace paths', async () => {
    const real = await safePath(ws, '.');
    expect(await safePath(ws, 'src/a.ts')).toBe(path.join(real, 'src', 'a.ts'));
    expect(await safePath(ws, '/workspace/src/a.ts')).toBe(path.join(real, 'src', 'a.ts'));
    expect(await safePath(ws, 'new/dir/file.ts')).toBe(path.join(real, 'new', 'dir', 'file.ts'));
  });

  it('rejects escapes', async () => {
    await expect(safePath(ws, '../x')).rejects.toThrow(/outside/);
    await expect(safePath(ws, path.join(outside, 'secret.txt'))).rejects.toThrow(/outside/);
  });

  it('rejects symlinks that point outside', async () => {
    await symlink(outside, path.join(ws, 'link'));
    await expect(safePath(ws, 'link/secret.txt')).rejects.toThrow(/outside/);
    await expect(safePath(ws, 'link/new-file.txt')).rejects.toThrow(/outside/);
  });
});

describe('tools', () => {
  it('lists, reads and writes files', async () => {
    const t = createTools(ws, fakeSandbox);
    expect(await t.list_files.execute!({ path: '.' }, opts)).toEqual(['src/a.ts']);
    expect(await t.read_file.execute!({ path: 'src/a.ts' }, opts)).toBe('export const a = 1;\n');
    expect(await t.write_file.execute!({ path: 'src/b/c.ts', content: 'x' }, opts)).toMatch(/wrote 1 bytes/);
    expect(await readFile(path.join(ws, 'src', 'b', 'c.ts'), 'utf8')).toBe('x');
  });

  it('runs commands only through the sandbox', async () => {
    const t = createTools(ws, fakeSandbox);
    expect(await t.run_command.execute!({ command: 'node --test' }, opts)).toMatchObject({ exitCode: 0 });
    expect(calls).toEqual(['node --test']);
  });
});

describe('docker sandbox commands', () => {
  it('isolates the container', () => {
    const args = dockerRunArgs({ image: 'node:24-slim', workspace: '/tmp/ws' }, 'box');
    const flag = (f: string) => args[args.indexOf(f) + 1];
    expect(flag('--network')).toBe('none');
    expect(flag('--cpus')).toBe('1');
    expect(flag('--memory')).toBe('512m');
    expect(flag('--pids-limit')).toBe('256');
    expect(flag('--cap-drop')).toBe('ALL');
    expect(args).toContain('--read-only');
    expect(flag('-v')).toBe('/tmp/ws:/workspace');
    expect(args.slice(-3)).toEqual(['node:24-slim', 'sleep', 'infinity']);
  });

  it('kills commands inside the container on timeout', () => {
    expect(dockerExecArgs('box', 'npm test', 30_500)).toEqual([
      'exec', 'box', 'timeout', '-s', 'KILL', '31', 'sh', '-c', 'npm test',
    ]);
  });

  it('keeps head and tail of long output', () => {
    const out = truncate('a'.repeat(50) + 'b'.repeat(50), 20);
    expect(out.startsWith('a'.repeat(10))).toBe(true);
    expect(out.endsWith('b'.repeat(10))).toBe(true);
    expect(out).toContain('80 chars truncated');
  });
});
