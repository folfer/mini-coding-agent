import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { MockLanguageModelV4 } from 'ai/test';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { summarize, toResult } from '../bench/score.js';
import { PRICES, runCodingAgent } from '../src/agent.js';
import type { Sandbox } from '../src/sandbox.js';

const usage = (input = 2000, output = 200) => ({
  inputTokens: { total: input, noCache: input, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: output, text: output, reasoning: undefined },
});
const toolStep = (toolName: string, input: object, u = usage()) => ({
  content: [{ type: 'tool-call' as const, toolCallId: '', toolName, input: JSON.stringify(input) }],
  finishReason: { unified: 'tool-calls' as const, raw: undefined },
  usage: u,
  warnings: [],
});
const textStep = (text: string) => ({
  content: [{ type: 'text' as const, text }],
  finishReason: { unified: 'stop' as const, raw: undefined },
  usage: usage(),
  warnings: [],
});

/** Replays steps in order; the last one repeats. */
function scripted(steps: (ReturnType<typeof toolStep> | ReturnType<typeof textStep>)[]) {
  let i = 0;
  return new MockLanguageModelV4({
    doGenerate: async () => {
      const s = steps[Math.min(i++, steps.length - 1)]!;
      return { ...s, content: s.content.map((c) => ('toolCallId' in c ? { ...c, toolCallId: `c${i}` } : c)) };
    },
  });
}

let ws: string;
const commands: string[] = [];
const sandbox: Sandbox = {
  exec: async (command) => {
    commands.push(command);
    return { exitCode: 0, output: '# pass 1', timedOut: false };
  },
};
const price = PRICES['deepseek-flash']!;

beforeEach(async () => {
  ws = await mkdtemp(path.join(tmpdir(), 'agent-'));
  commands.length = 0;
});
afterEach(() => rm(ws, { recursive: true, force: true }));

describe('coding agent loop (mock model, fake sandbox)', () => {
  it('edits a file, runs the tests and stops with a summary', async () => {
    const model = scripted([
      toolStep('write_file', { path: 'src/fix.ts', content: 'export const ok = true;\n' }),
      toolStep('run_command', { command: "node --test 'test/**/*.test.ts'" }),
      textStep('Fixed the off-by-one in src/fix.ts.'),
    ]);
    const r = await runCodingAgent('fix it', { model, price, workspace: ws, sandbox });

    expect(r.stopReason).toBe('done');
    expect(r.steps).toBe(3);
    expect(r.summary).toMatch(/off-by-one/);
    expect(await readFile(path.join(ws, 'src/fix.ts'), 'utf8')).toBe('export const ok = true;\n');
    expect(commands).toEqual(["node --test 'test/**/*.test.ts'"]);
    expect(r.toolCalls).toEqual([
      { tool: 'write_file', ok: true },
      { tool: 'run_command', ok: true },
    ]);
  });

  it('stops at the step limit', async () => {
    const model = scripted([toolStep('list_files', { path: '.' })]);
    const r = await runCodingAgent('loop', { model, price, workspace: ws, sandbox, maxSteps: 4 });
    expect(r.stopReason).toBe('max-steps');
    expect(model.doGenerateCalls).toHaveLength(4);
  });

  it('stops when the cost budget is exceeded', async () => {
    // 200k fresh input tokens = $0.06 at deepseek-flash peak price, over the $0.05 budget.
    const model = scripted([toolStep('list_files', { path: '.' }, usage(200_000, 10))]);
    const r = await runCodingAgent('expensive', { model, price, workspace: ws, sandbox });
    expect(r.stopReason).toBe('budget');
    expect(model.doGenerateCalls).toHaveLength(1);
  });

  it('reports a path escape as a tool error and keeps going', async () => {
    const model = scripted([toolStep('read_file', { path: '../../etc/passwd' }), textStep('Could not read it.')]);
    const r = await runCodingAgent('read', { model, price, workspace: ws, sandbox });
    expect(r.toolCalls).toEqual([{ tool: 'read_file', ok: false }]);
    expect(r.stopReason).toBe('done');
  });
});

describe('benchmark scoring', () => {
  const report = { stopReason: 'done' as const, summary: '', steps: 6, inputTokens: 1, outputTokens: 1, costUsd: 0.002, wallMs: 30_000 };

  it('passes only when the official tests exit 0', () => {
    const calls = [{ tool: 'run_command', ok: true }, { tool: 'read_file', ok: false }];
    const pass = toResult('a', { ...report, toolCalls: calls }, { exitCode: 0, output: 'ok' });
    const fail = toResult('b', { ...report, toolCalls: [], stopReason: 'max-steps', steps: 20 }, { exitCode: 1, output: 'not ok' });
    expect(pass).toMatchObject({ passed: true, toolCalls: 2, toolErrors: 1, commands: 1 });
    expect(fail.passed).toBe(false);

    const s = summarize([pass, fail]);
    expect(s).toMatchObject({ tasks: 2, passed: 1, passRate: 0.5, avgSteps: 13, totalCostUsd: 0.004, toolErrorRate: 0.5 });
    expect(s.stopReasons).toEqual({ done: 1, 'max-steps': 1 });
  });

  it('counts a run as verified only if a command ran after its last edit', () => {
    const verified = (...tools: string[]) =>
      toResult('a', { ...report, toolCalls: tools.map((tool) => ({ tool, ok: true })) }, { exitCode: 0, output: '' }).verifiedLastEdit;
    expect(verified('write_file', 'run_command')).toBe(true);
    expect(verified('run_command', 'write_file')).toBe(false);
    expect(verified('read_file', 'run_command')).toBe(false); // no edit at all
  });
});
