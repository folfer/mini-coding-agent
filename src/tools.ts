import { mkdir, readdir, readFile, realpath, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { tool } from 'ai';
import { z } from 'zod';
import type { Sandbox } from './sandbox.js';

const MAX_READ = 20_000;
const MAX_LIST = 300;
const SKIP_DIRS = new Set(['.git', 'node_modules', '__pycache__', '.venv']);

/**
 * Resolves a model-supplied path inside the workspace. Rejects `..` escapes, absolute paths elsewhere and
 * symlinks that point outside (checked on the nearest existing ancestor, so new files are covered too).
 */
export async function safePath(workspace: string, p: string): Promise<string> {
  const root = await realpath(workspace);
  const rel = p.startsWith('/workspace') ? p.slice('/workspace'.length).replace(/^\//, '') : p;
  const abs = path.resolve(root, rel);
  let existing = abs;
  while (!(await stat(existing).then(() => true, () => false))) existing = path.dirname(existing);
  const real = path.join(await realpath(existing), path.relative(existing, abs));
  if (real !== root && !real.startsWith(root + path.sep)) throw new Error(`Path outside the workspace: ${p}`);
  return real;
}

async function listFiles(root: string, dir: string, out: string[]): Promise<void> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (out.length >= MAX_LIST) return;
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await listFiles(root, full, out);
    else out.push(path.relative(root, full));
  }
}

export function createTools(workspace: string, sandbox: Sandbox, commandTimeoutMs = 60_000) {
  return {
    list_files: tool({
      description: 'List files under a directory of the repository (recursive, relative paths).',
      inputSchema: z.object({ path: z.string().default('.').describe('Directory relative to the repo root') }),
      execute: async ({ path: dir }) => {
        const root = await safePath(workspace, '.');
        const out: string[] = [];
        await listFiles(root, await safePath(workspace, dir), out);
        return out.length >= MAX_LIST ? [...out, `... (truncated at ${MAX_LIST} entries)`] : out;
      },
    }),

    read_file: tool({
      description: 'Read a UTF-8 text file from the repository.',
      inputSchema: z.object({ path: z.string().describe('File path relative to the repo root') }),
      execute: async ({ path: p }) => {
        const text = await readFile(await safePath(workspace, p), 'utf8');
        return text.length > MAX_READ ? `${text.slice(0, MAX_READ)}\n... [truncated]` : text;
      },
    }),

    write_file: tool({
      description: 'Create or overwrite a file with the full new content. Parent directories are created.',
      inputSchema: z.object({
        path: z.string().describe('File path relative to the repo root'),
        content: z.string().describe('Complete file content'),
      }),
      execute: async ({ path: p, content }) => {
        const target = await safePath(workspace, p);
        await mkdir(path.dirname(target), { recursive: true });
        await writeFile(target, content);
        return `wrote ${Buffer.byteLength(content)} bytes to ${path.relative(await safePath(workspace, '.'), target)}`;
      },
    }),

    run_command: tool({
      description:
        'Run a shell command in the repository root inside an isolated container (no network, 1 CPU, 512 MB). ' +
        'Returns exit code and combined output.',
      inputSchema: z.object({ command: z.string().min(1).max(2_000) }),
      execute: async ({ command }) => sandbox.exec(command, commandTimeoutMs),
    }),
  };
}

export type Tools = ReturnType<typeof createTools>;
