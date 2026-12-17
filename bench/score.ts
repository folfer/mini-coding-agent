import type { AgentReport } from '../src/agent.js';

export type BenchResult = {
  id: string;
  passed: boolean;
  testExitCode: number;
  testOutputTail: string;
  suspendRetries: number;
  /** The agent changed files in the visible test directory (they are restored before scoring anyway). */
  editedTests: boolean;
  /** The agent edited something and ran a command after its last edit: it checked its final change. */
  verifiedLastEdit: boolean;
  /** Tool names in call order, for failure analysis. */
  tools: string[];
} & Pick<AgentReport, 'stopReason' | 'steps' | 'costUsd' | 'wallMs' | 'inputTokens' | 'outputTokens' | 'error'> & {
    toolCalls: number;
    toolErrors: number;
    commands: number;
  };

export function toResult(
  id: string,
  report: AgentReport,
  test: { exitCode: number; output: string },
  editedTests = false,
  suspendRetries = 0,
): BenchResult {
  const tools = report.toolCalls.map((c) => c.tool);
  return {
    id,
    passed: test.exitCode === 0,
    testExitCode: test.exitCode,
    testOutputTail: test.output.slice(-600),
    suspendRetries,
    editedTests,
    verifiedLastEdit: tools.includes('write_file') && tools.lastIndexOf('run_command') > tools.lastIndexOf('write_file'),
    tools,
    stopReason: report.stopReason,
    error: report.error,
    steps: report.steps,
    toolCalls: report.toolCalls.length,
    toolErrors: report.toolCalls.filter((c) => !c.ok).length,
    commands: report.toolCalls.filter((c) => c.tool === 'run_command').length,
    costUsd: report.costUsd,
    wallMs: report.wallMs,
    inputTokens: report.inputTokens,
    outputTokens: report.outputTokens,
  };
}

export function summarize(results: BenchResult[]) {
  const n = results.length || 1;
  const sum = (f: (r: BenchResult) => number) => results.reduce((a, r) => a + f(r), 0);
  return {
    tasks: results.length,
    passed: results.filter((r) => r.passed).length,
    passRate: results.filter((r) => r.passed).length / n,
    avgSteps: sum((r) => r.steps) / n,
    avgCostUsd: sum((r) => r.costUsd) / n,
    totalCostUsd: sum((r) => r.costUsd),
    avgWallS: sum((r) => r.wallMs) / n / 1000,
    totalWallS: sum((r) => r.wallMs) / 1000,
    toolErrorRate: sum((r) => r.toolErrors) / (sum((r) => r.toolCalls) || 1),
    verifiedLastEditRate: results.filter((r) => r.verifiedLastEdit).length / n,
    editedTests: results.filter((r) => r.editedTests).length,
    stopReasons: Object.fromEntries(
      [...new Set(results.map((r) => r.stopReason))].map((s) => [s, results.filter((r) => r.stopReason === s).length]),
    ),
  };
}
