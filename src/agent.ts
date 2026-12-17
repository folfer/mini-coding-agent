import { isStepCount, type LanguageModel, type LanguageModelUsage, type StopCondition, ToolLoopAgent } from 'ai';
import type { Sandbox } from './sandbox.js';
import { createTools, type Tools } from './tools.js';

export const INSTRUCTIONS = `You are a careful coding agent working on a small repository mounted at /workspace.
Tools: list_files and read_file to explore, write_file to edit (always send the complete file), run_command to run
shell commands inside an isolated container with no network (Node 24 runs .ts files directly; Python 3 is available
in Python repos; nothing can be installed).
Work like this: explore, read the relevant code and tests, make the smallest change that solves the task, then run
the tests. Do not edit or delete existing tests to make them pass. When the tests pass, stop calling tools and reply
with a one-paragraph summary of what you changed.`;

/** USD per 1M tokens. */
export type Price = { input: number; cachedInput: number; output: number };

// Peak-hour list prices from api-docs.deepseek.com/quick_start/pricing (checked 2026-12-17).
// Off-peak is half, so these estimates are an upper bound.
export const PRICES: Record<string, Price> = {
  'deepseek-flash': { input: 0.3, cachedInput: 0.006, output: 1.2 },
  'deepseek-v4-pro': { input: 1.32, cachedInput: 0.044, output: 3.96 },
};

export function priceFor(modelId: string, env = process.env): Price {
  const custom = env.LLM_PRICE_PER_MTOK?.split(',').map(Number);
  if (custom?.length === 3 && custom.every(Number.isFinite)) {
    return { input: custom[0]!, cachedInput: custom[1]!, output: custom[2]! };
  }
  const price = PRICES[modelId];
  if (!price) throw new Error(`No price for ${modelId}: set LLM_PRICE_PER_MTOK=input,cachedInput,output (USD per 1M tokens)`);
  return price;
}

export function costUsd(u: LanguageModelUsage, p: Price): number {
  const cached = u.inputTokenDetails?.cacheReadTokens ?? 0;
  const fresh = (u.inputTokens ?? 0) - cached;
  return (fresh * p.input + cached * p.cachedInput + (u.outputTokens ?? 0) * p.output) / 1e6;
}

export type AgentReport = {
  stopReason: 'done' | 'max-steps' | 'budget' | 'error';
  summary: string;
  error?: string;
  steps: number;
  toolCalls: { tool: string; ok: boolean }[];
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  wallMs: number;
};

export type CodingAgentOptions = {
  model: LanguageModel;
  price: Price;
  workspace: string;
  sandbox: Sandbox;
  maxSteps?: number;
  budgetUsd?: number;
  totalTimeoutMs?: number;
};

export async function runCodingAgent(task: string, o: CodingAgentOptions): Promise<AgentReport> {
  const { maxSteps = 20, budgetUsd = 0.05, totalTimeoutMs = 10 * 60_000 } = o;
  const spent = (steps: { usage: LanguageModelUsage }[]) => steps.reduce((s, st) => s + costUsd(st.usage, o.price), 0);
  const overBudget: StopCondition<Tools> = ({ steps }) => spent(steps) > budgetUsd;

  const agent = new ToolLoopAgent({
    model: o.model,
    instructions: INSTRUCTIONS,
    tools: createTools(o.workspace, o.sandbox),
    stopWhen: [isStepCount(maxSteps), overBudget],
    maxRetries: 2,
  });

  const t0 = performance.now();
  try {
    const result = await agent.generate({ prompt: task, timeout: { totalMs: totalTimeoutMs, stepMs: 180_000 } });
    const cost = spent(result.steps);
    const errored = new Set(
      result.steps.flatMap((s) => s.content.flatMap((p) => (p.type === 'tool-error' ? [p.toolCallId] : []))),
    );
    let stopReason: AgentReport['stopReason'] = 'done';
    if (result.stoppedBy === 'stop-condition') stopReason = cost > budgetUsd ? 'budget' : 'max-steps';
    return {
      stopReason,
      summary: result.text,
      steps: result.steps.length,
      toolCalls: result.steps.flatMap((s) =>
        s.toolCalls.map((c) => ({ tool: c.toolName, ok: !c.invalid && !errored.has(c.toolCallId) })),
      ),
      inputTokens: result.totalUsage.inputTokens ?? 0,
      outputTokens: result.totalUsage.outputTokens ?? 0,
      costUsd: cost,
      wallMs: performance.now() - t0,
    };
  } catch (err) {
    return {
      stopReason: 'error',
      summary: '',
      error: err instanceof Error ? err.message : String(err),
      steps: 0,
      toolCalls: [],
      inputTokens: 0,
      outputTokens: 0,
      costUsd: 0,
      wallMs: performance.now() - t0,
    };
  }
}
