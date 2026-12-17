// Usage: pnpm start <repo-dir> "<task>"      (SANDBOX_IMAGE=python:3.13-slim for Python repos)
// The agent edits files in <repo-dir> directly; commands run in a throwaway container.
import path from 'node:path';
import { priceFor, runCodingAgent } from './agent.js';
import { getModel } from './llm.js';
import { DockerSandbox } from './sandbox.js';

const [dir, ...rest] = process.argv.slice(2);
const task = rest.join(' ');
if (!dir || !task) {
  console.error('Usage: pnpm start <repo-dir> "<task>"');
  process.exit(1);
}

const workspace = path.resolve(dir);
const { model, modelId } = getModel();
const sandbox = new DockerSandbox({ image: process.env.SANDBOX_IMAGE ?? 'node:24-slim', workspace });
await sandbox.start();
try {
  const r = await runCodingAgent(task, {
    model,
    price: priceFor(modelId),
    workspace,
    sandbox,
    maxSteps: Number(process.env.AGENT_MAX_STEPS ?? 20),
    budgetUsd: Number(process.env.AGENT_BUDGET_USD ?? 0.05),
  });
  console.log(r.toolCalls.map((c) => `${c.tool}${c.ok ? '' : ' (error)'}`).join(' -> '));
  console.log(`\n${r.summary || r.error || '(no summary)'}\n`);
  console.log(`${r.stopReason} | ${r.steps} steps | $${r.costUsd.toFixed(4)} | ${(r.wallMs / 1000).toFixed(1)}s`);
} finally {
  await sandbox.stop();
}
