import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';

export type ExecResult = { exitCode: number; output: string; timedOut: boolean };

/** Where run_command executes. DockerSandbox in real runs, a fake in tests. */
export interface Sandbox {
  exec(command: string, timeoutMs?: number): Promise<ExecResult>;
}

export type DockerOptions = {
  image: string;
  /** Absolute host path mounted read-write at /workspace. */
  workspace: string;
  cpus?: number;
  memory?: string;
  pidsLimit?: number;
};

const MAX_OUTPUT = 8_000;

/** Keeps the head and tail of long outputs: test runners print the summary at the end. */
export function truncate(s: string, max = MAX_OUTPUT): string {
  if (s.length <= max) return s;
  const half = Math.floor(max / 2);
  return `${s.slice(0, half)}\n... [${s.length - max} chars truncated] ...\n${s.slice(-half)}`;
}

export function dockerRunArgs(o: DockerOptions, name: string): string[] {
  return [
    'run', '-d', '--rm', '--name', name,
    '--network', 'none', // no exfiltration, no package installs
    '--cpus', String(o.cpus ?? 1),
    '--memory', o.memory ?? '512m',
    '--pids-limit', String(o.pidsLimit ?? 256),
    '--cap-drop', 'ALL',
    '--security-opt', 'no-new-privileges',
    '--read-only', '--tmpfs', '/tmp:rw,size=64m',
    '--user', '1000:1000', '-e', 'HOME=/tmp', '-e', 'PYTHONDONTWRITEBYTECODE=1',
    '-v', `${o.workspace}:/workspace`, '-w', '/workspace',
    o.image, 'sleep', 'infinity',
  ];
}

export function dockerExecArgs(name: string, command: string, timeoutMs: number): string[] {
  // `timeout` runs inside the container, so a runaway process is killed there, not just abandoned.
  return ['exec', name, 'timeout', '-s', 'KILL', String(Math.ceil(timeoutMs / 1000)), 'sh', '-c', command];
}

function docker(args: string[], timeoutMs: number): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    execFile('docker', args, { timeout: timeoutMs, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      const code = err ? (typeof err.code === 'number' ? err.code : 1) : 0;
      resolve({ code, stdout, stderr: stderr || (err && typeof err.code !== 'number' ? err.message : '') });
    });
  });
}

export class DockerSandbox implements Sandbox {
  readonly name = `mini-agent-${randomUUID().slice(0, 8)}`;

  constructor(private readonly options: DockerOptions) {}

  async start(): Promise<void> {
    const r = await docker(dockerRunArgs(this.options, this.name), 120_000);
    if (r.code !== 0) throw new Error(`docker run failed: ${r.stderr.trim()}`);
  }

  async exec(command: string, timeoutMs = 60_000): Promise<ExecResult> {
    const r = await docker(dockerExecArgs(this.name, command, timeoutMs), timeoutMs + 10_000);
    return {
      exitCode: r.code,
      timedOut: r.code === 137 || r.code === 124,
      output: truncate(`${r.stdout}${r.stderr}`),
    };
  }

  async stop(): Promise<void> {
    await docker(['rm', '-f', this.name], 30_000);
  }
}
