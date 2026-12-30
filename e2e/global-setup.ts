/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

export default function globalSetup(): void {
  const root = resolve(__dirname, "..");
  execFileSync("pnpm", ["--filter", "@qingjian/web", "exec", "tsx", "scripts/e2e-seed.ts"], {
    cwd: root,
    stdio: "inherit",
  });
}
