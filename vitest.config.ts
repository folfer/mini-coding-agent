import { defineConfig } from 'vitest/config';

// tasks/ contains the benchmark repos (node:test files run inside the sandbox), not this project's tests.
export default defineConfig({ test: { include: ['test/**/*.test.ts'] } });
