# Mini Coding Agent
> A coding agent in about 340 lines of TypeScript: four tools, a Docker sandbox with no network, and a benchmark scored by hidden tests.

[![CI](https://github.com/folfer/mini-coding-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/folfer/mini-coding-agent/actions/workflows/ci.yml) ![License: MIT](https://img.shields.io/badge/license-MIT-blue) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6)

## What this demonstrates

- **The whole agent loop, small enough to read in one sitting**: Vercel AI SDK 7 `ToolLoopAgent` with `list_files`, `read_file`, `write_file` and `run_command`. No framework on top.
- **Sandboxed execution**: every command runs in a throwaway container with `--network none`, 1 CPU, 512 MB, a PID limit, all capabilities dropped, a read-only root filesystem, a non-root user and a per-command timeout. Only the workspace is mounted.
- **Guardrails on the loop**: max steps, a per-task USD budget computed from token usage, path checks that keep file tools inside the workspace (symlinks included), and output truncation.
- **A benchmark that can't be gamed from inside**: each task runs in a fresh temp copy, then the original visible tests are restored and hidden tests are added before scoring. The bench also records whether the agent touched the tests and whether it ran them after its last edit.
- **Real numbers**: pass rate, steps, cost and wall time against `deepseek-flash`, plus a step-limit ablation.

## Architecture

```mermaid
flowchart LR
  T[Task prompt] --> A[ToolLoopAgent<br/>deepseek-flash]
  A -->|list_files · read_file · write_file| W[(Workspace<br/>temp copy of the repo)]
  A -->|run_command| S[Docker sandbox<br/>no network · 1 CPU · 512 MB<br/>read-only root · uid 1000]
  S --- W
  G{{max steps · USD budget<br/>path guard · timeouts}} -.-> A
  B[bench/run.ts] -->|fresh copy + container per task| A
  B --> H[Restore visible tests<br/>+ add hidden tests] --> S
  S --> R[bench/results/*.json<br/>pass · steps · cost · time]
```

## Quick start

Requires Docker.

```bash
pnpm install
cp .env.example .env                 # set DEEPSEEK_API_KEY
docker pull node:24-slim && docker pull python:3.13-slim

# run the agent on any folder (it edits the files there)
pnpm start ./some-repo "The test in test/foo.test.ts fails. Fix the bug."

BENCH_REPEATS=3 pnpm bench           # 10 tasks x 3, ~$0.04, ~5 min
pnpm bench 04-ts-cpf 09-py-median    # selected tasks

pnpm test && pnpm typecheck          # offline: mock model, no Docker
```

## Configuration

| Variable | Default | Description |
|---|---|---|
| `LLM_PROVIDER` | `deepseek` | `deepseek` \| `openai` \| `anthropic` \| `ollama` |
| `LLM_MODEL` | `deepseek-flash` | Required for providers other than DeepSeek |
| `DEEPSEEK_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` | | Key for the chosen provider |
| `OLLAMA_BASE_URL` | `http://localhost:11434/v1` | Ollama's OpenAI-compatible endpoint |
| `LLM_PRICE_PER_MTOK` | known DeepSeek prices | `input,cachedInput,output` in USD per 1M tokens, required for other models |
| `AGENT_MAX_STEPS` | `20` | Hard step limit (one step = one model call) |
| `AGENT_BUDGET_USD` | `0.05` | Per-task cost ceiling |
| `SANDBOX_IMAGE` | `node:24-slim` | Image for `pnpm start` (each bench task sets its own) |
| `BENCH_REPEATS` / `BENCH_OUT` | `1` / `latest` | Runs per task / results file name |

## How it works

- **`src/agent.ts`**: the system prompt (explore, make the smallest change, run the tests, don't touch existing tests), a `ToolLoopAgent` with `isStepCount(maxSteps)` plus a budget stop condition, and a report with steps, tool calls, tokens, cost and wall time. The loop ends when the model answers without calling a tool.
- **`src/tools.ts`**: file tools work on the host copy of the workspace through `safePath`, which resolves symlinks and rejects anything outside the workspace. `write_file` always takes the whole file: simpler than diffs, and fine for small repos. `run_command` goes to the sandbox.
- **`src/sandbox.ts`**: one long-lived container per task (`docker run -d ... sleep infinity`), commands via `docker exec ... timeout -s KILL`, output truncated to head + tail, `docker rm -f` at the end. Node 24 runs `.ts` files natively, so the TypeScript tasks need no install step inside a network-less box.
- **`tasks/`**: 10 small repos (8 TS/JS, 2 Python): bug fixes and implementations from a doc comment, with Brazilian flavor (CPF validation, BRL parsing, dd/mm/yyyy dates). Each task has `repo/` (what the agent sees), `hidden/` (extra tests) and `solution/` (reference fix). An offline test checks that every task fails as given and passes with its reference solution.
- **`bench/`**: fresh temp copy and container per run, agent, test-tampering check, then the official tests in the same sandbox. Runs that overlap a laptop suspend are re-run, so sleep doesn't show up as wall time.

## Results

`deepseek-flash` (provider default, thinking on), 2026-12-17, 10 tasks × 3 repeats = 30 runs per configuration. Each run gets a fresh workspace and a fresh container. Raw data, including the tool call order of every run: [`bench/results/`](bench/results/).

| Configuration | Pass rate (hidden tests) | Avg steps | Avg cost / task | Avg agent time | Ran tests after last edit | Stop reasons |
|---|---|---|---|---|---|---|
| Default: 20 steps, $0.05 budget | **100%** (30/30) | 5.3 | $0.0012 | 7.6 s (p95 10.5 s) | 100% | 30 × `done` |
| Ablation: 4 steps | 100% (30/30) | 4.0 | $0.0009 | 5.7 s | 93% | 29 × `max-steps` |
| Ablation: 3 steps | 100% (30/30) | 3.0 | $0.0007 | 4.2 s | 10% | 30 × `max-steps` |

Other numbers from the default run: 0 tool errors, 0 runs that touched the visible tests, at most 7 steps and $0.0021 for a single task, about 7k input and 700 output tokens per task. The whole 30-run benchmark costs $0.035 and takes about 5 minutes, container start-up included. Costs use DeepSeek's peak-hour list price (off-peak is half).

### What the runs show

1. **The model follows one playbook.** 29 of the 30 default runs: list the files, read the source and the test (2–3 files, often in parallel in one step), write the fix, run the tests (sometimes twice), stop; the other one skipped the listing. All 30 wrote the fix exactly once, and none ran the tests *before* editing to reproduce the failure.
2. **Verifying and summarizing take about 40% of the cost and time, and on these tasks they never changed the outcome.** With a 3-step limit the agent stops right after its first write, usually without running anything (10% verified), and the hidden tests still pass. Default vs 3 steps: $0.0012 vs $0.0007 per task, 7.6 s vs 4.2 s.
3. **Blind edits are not free, though.** An earlier 3-step run (same day, before the tool-order logging was added) passed 29/30: in `03-js-format-date` the step limit hit while the file still had the original month-off-by-one bug. That is the failure verification exists to catch. With the default limit it never happened in 90 runs (3 full benchmark runs on 2026-12-17, all 30/30).
4. **`max-steps` does not mean failure.** At 4 steps, 29 runs were cut off before the closing summary, most of them right after running the tests, and all 30 passed the hidden tests. A harness that treated a step-limit stop as a failure would have reported 3% instead of 100%. Judge an agent by what it left behind (here, the hidden tests), not by how the loop ended.
5. **The bench is saturated for this model**: see the first point under "Where this breaks".

## Where this breaks

- **The benchmark is too easy for this model.** Every task is one file and fully specified. 100% here means "the harness works and the model handles small, clear tasks", not "the agent writes reliable code". Multi-file changes, vague bug reports and tasks whose tests have to be written first would separate models better.
- **Whole-file writes** don't scale to large files: tokens grow with file size, and a truncated write breaks the file. Larger repos need diff/patch edits.
- **Docker isolation is not a VM.** The flags close the obvious holes (network, privileges, root filesystem, resources), but containers share the host kernel. Use gVisor or Firecracker for untrusted code at scale.
- **No dependency installs** (no network), so tasks can only use what the image ships. A real agent needs a pre-built image per project, or an allowlisted package proxy.
- **The budget is checked after each step**, so a step can go over it; no new model call starts after that.
- **File tools run on the host**, not in the container. The path guard covers that, but a sandbox-only design (files read and written through `docker exec`) would be stricter.

## Project structure

```
src/
  agent.ts       ToolLoopAgent, instructions, stop conditions, report
  tools.ts       list_files, read_file, write_file, run_command + path guard
  sandbox.ts     Docker sandbox (args builder, exec with timeout, cleanup)
  llm.ts         provider picked from env
  cli.ts         pnpm start <repo-dir> "<task>"
bench/
  tasks.ts       load tasks, temp workspaces, restore/add tests, tamper check
  score.ts       per-run result and summary
  run.ts         benchmark runner
  results/       latest.json, max-steps-4.json, max-steps-3.json (committed, real runs)
tasks/           10 tasks: repo/, hidden/, solution/, task.json
test/            offline tests (tools, sandbox args, scoring, tasks are solvable)
```

## 🇧🇷 Resumo em português

**O que é:** um agente de código mínimo (cerca de 340 linhas de TypeScript, mais 210 do benchmark) com quatro ferramentas: listar, ler e escrever arquivos e rodar comandos. Todo comando roda num container Docker descartável, sem rede, com limite de CPU, memória e processos, sistema de arquivos somente leitura e usuário sem privilégios. O loop tem limite de passos, teto de custo por tarefa e timeouts.

**Como rodar:** `pnpm install`, coloque a `DEEPSEEK_API_KEY` no `.env` e rode `pnpm start ./pasta "descrição da tarefa"`. O benchmark (`BENCH_REPEATS=3 pnpm bench`) roda 10 tarefas pequenas (8 em TS/JS e 2 em Python, como validação de CPF e parsing de valores em reais). Cada uma roda numa cópia temporária, e testes ocultos decidem se passou. Os testes do projeto (`pnpm test`) rodam offline, sem Docker nem chave de API.

**O que demonstra:** o loop de agente sem framework, execução isolada, guardrails e um benchmark que o agente não consegue burlar editando os testes. Resultado real com `deepseek-flash`: 100% das tarefas resolvidas em 30 execuções, 5,3 passos, US$ 0,0012 e 7,6 s por tarefa em média. O teste de limites mostra que o modelo acerta a primeira edição nessas tarefas: com só 3 passos ele edita sem rodar os testes e ainda passa, mas numa das execuções isso deixou um bug para trás. Também mostra que parar por limite de passos não significa falhar. O benchmark está fácil demais para esse modelo, e o README diz isso.

## License

[MIT](LICENSE) © 2026 Victor Calazans
