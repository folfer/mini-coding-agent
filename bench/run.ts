// Benchmark: every task runs in a fresh temp copy + fresh container, then the official (hidden) tests decide.
// Usage: pnpm bench            pnpm bench 04-ts-cpf 09-py-median
// Env: BENCH_REPEATS=3 repeats each task, BENCH_OUT=name writes bench/results/<name>.json (default latest)
import { mkdirSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { priceFor, runCodingAgent } from '../src/agent.js';
import { getModel } from '../src/llm.js';
import { DockerSandbox } from '../src/sandbox.js';
import { type BenchResult, summarize, toResult } from './score.js';
import { applyOfficialTests, loadTasks, prepareWorkspace, type Task, testsChanged } from './tasks.js';

const only = process.argv.slice(2);
const tasks = loadTasks().filter((t) => only.length === 0 || only.includes(t.id));
const repeats = Number(process.env.BENCH_REPEATS ?? 1);
const maxSteps = Number(process.env.AGENT_MAX_STEPS ?? 20);
const budgetUsd = Number(process.env.AGENT_BUDGET_USD ?? 0.05);
const { model, provider, modelId } = getModel();
const price = priceFor(modelId);

async function attempt(task: Task) {
  const ws = await prepareWorkspace(task);
  const sandbox = new DockerSandbox({ image: task.image, workspace: ws });
  await sandbox.start();
  try {
    const report = await runCodingAgent(task.prompt, { model, price, workspace: ws, sandbox, maxSteps, budgetUsd });
    const editedTests = await testsChanged(task, ws);
    await applyOfficialTests(task, ws);
    const test = await sandbox.exec(task.test, 120_000);
    return { report, test, editedTests };
  } finally {
    await sandbox.stop();
    await rm(ws, { recursive: true, force: true });
  }
}

// A laptop that suspends mid-run (lid closed) freezes the event loop: wall time and timeouts become meaningless.
// We watch the gap between 1 s ticks and re-run any task that spanned a host suspend.
async function runTask(task: Task): Promise<BenchResult> {
  for (let retry = 0; ; retry++) {
    let last = Date.now();
    let maxGap = 0;
    const tick = setInterval(() => {
      maxGap = Math.max(maxGap, Date.now() - last);
      last = Date.now();
    }, 1000);
    const { report, test, editedTests } = await attempt(task);
    clearInterval(tick);
    if (Math.max(maxGap, Date.now() - last) < 10_000 || retry === 4) return toResult(task.id, report, test, editedTests, retry);
    console.log(`  ${task.id}: host suspended during the run, retrying`);
  }
}

const results: (BenchResult & { repeat: number })[] = [];
for (const task of tasks) {
  for (let r = 1; r <= repeats; r++) {
    const res = await runTask(task);
    results.push({ ...res, repeat: r });
    console.log(
      `${res.passed ? 'PASS' : 'FAIL'} ${task.id}#${r} ${res.stopReason} ${res.steps} steps ` +
        `$${res.costUsd.toFixed(4)} ${(res.wallMs / 1000).toFixed(1)}s${res.error ? ` (${res.error})` : ''}`,
    );
  }
}

const summary = summarize(results);
mkdirSync(new URL('./results/', import.meta.url), { recursive: true });
writeFileSync(
  new URL(`./results/${process.env.BENCH_OUT ?? 'latest'}.json`, import.meta.url),
  `${JSON.stringify({ date: new Date().toISOString(), provider, modelId, maxSteps, budgetUsd, repeats, summary, results }, null, 2)}\n`,
);

console.log(`
| Metric | Value |
|---|---|
| Runs (tasks x repeats) | ${summary.tasks} (${tasks.length} x ${repeats}) |
| Pass rate (hidden tests) | ${(summary.passRate * 100).toFixed(1)}% (${summary.passed}/${summary.tasks}) |
| Avg steps | ${summary.avgSteps.toFixed(1)} |
| Avg cost per task | $${summary.avgCostUsd.toFixed(4)} |
| Total cost | $${summary.totalCostUsd.toFixed(4)} |
| Avg agent wall time | ${summary.avgWallS.toFixed(1)}s |
| Tool error rate | ${(summary.toolErrorRate * 100).toFixed(1)}% |
| Ran tests after its last edit | ${(summary.verifiedLastEditRate * 100).toFixed(1)}% |
| Runs that edited the visible tests | ${summary.editedTests} |
| Stop reasons | ${JSON.stringify(summary.stopReasons)} |
`);
