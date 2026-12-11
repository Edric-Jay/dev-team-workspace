import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const frontendDir = path.join(__dirname, '../src/frontend');

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 60_000,
  outputDir: 'test-results',
  use: {
    baseURL: 'http://127.0.0.1:3020',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run dev -- --hostname 127.0.0.1 --port 3020',
    cwd: frontendDir,
    url: 'http://127.0.0.1:3020',
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
