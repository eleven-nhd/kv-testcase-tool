import { defineConfig } from '@playwright/test';

const PORT = Number(process.env.BENCH_PORT ?? 3100);

// The harness (src/run/playwright.ts) selects the test directory, the app variant and how to start the app via env:
//   TEST_DIR, REPORT_FILE, BUGS, SERVER_SCRIPT (tsx script, benchmark apps) or
//   SERVER_CMD / SERVER_CWD / SERVER_ENV / HEALTH_PATH (any command, third-party apps).
export default defineConfig({
  testDir: process.env.TEST_DIR ?? './tests',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['json', { outputFile: process.env.REPORT_FILE ?? 'reports/last-run.json' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: process.env.SERVER_CMD ?? `npx tsx ${process.env.SERVER_SCRIPT ?? 'benchmarks/bookshelf/src/server.ts'}`,
    cwd: process.env.SERVER_CWD,
    env: { PORT: String(PORT), BUGS: process.env.BUGS ?? '', ...(process.env.SERVER_ENV ? JSON.parse(process.env.SERVER_ENV) : {}) },
    url: `http://localhost:${PORT}${process.env.HEALTH_PATH ?? '/healthz'}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
