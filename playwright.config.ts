/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { defineConfig } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? "3100");
const baseUrl = `http://127.0.0.1:${PORT}`;
const channel = process.env.PLAYWRIGHT_CHANNEL || (process.env.CI ? "" : "chrome");
const serverEnv = Object.fromEntries(
  Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined),
);

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: baseUrl,
    trace: "retain-on-failure",
    ...(channel ? { channel } : {}),
  },
  webServer: {
    command: `pnpm --filter @qingjian/web exec next start -p ${PORT}`,
    url: `${baseUrl}/healthz`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      ...serverEnv,
      BETTER_AUTH_URL: baseUrl,
      PUBLIC_BASE_URL: baseUrl,
      APP_DOMAIN: "localhost",
    },
  },
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
});
