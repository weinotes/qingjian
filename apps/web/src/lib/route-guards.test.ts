/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const SRC_DIR = fileURLToPath(new URL("..", import.meta.url));

function sourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry.startsWith(".")) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) files.push(...sourceFiles(path));
    else if (/\.(ts|tsx)$/.test(entry) && !entry.endsWith(".test.ts")) files.push(path);
  }
  return files;
}

describe("route and action authorization guards", () => {
  it("guards every admin page and route handler", () => {
    const adminDir = join(SRC_DIR, "app", "admin");
    const offenders: string[] = [];
    for (const file of sourceFiles(adminDir)) {
      if (!file.endsWith("page.tsx") && !file.endsWith("route.ts")) continue;
      const contents = readFileSync(file, "utf8");
      const guarded =
        contents.includes("requireAdmin(") ||
        (contents.includes("getSessionUser") &&
          contents.includes("getRolesForUser") &&
          (contents.includes("can(") || contents.includes("roles.some(")));
      if (!guarded) offenders.push(file.replace(SRC_DIR, ""));
    }
    expect(offenders.sort()).toEqual([]);
  });

  it("guards every /api/v1 route handler with the Open API token check", () => {
    const apiDir = join(SRC_DIR, "app", "api", "v1");
    const offenders: string[] = [];
    for (const file of sourceFiles(apiDir)) {
      if (!file.endsWith("route.ts")) continue;
      const contents = readFileSync(file, "utf8");
      if (!contents.includes("authenticateApiRequest")) {
        offenders.push(file.replace(SRC_DIR, ""));
      }
    }
    expect(offenders.sort()).toEqual([]);
  });

  it("keeps session checks in every server action file", () => {
    const publicByDesign = new Set(["lib/auth-actions.ts", "lib/setup-actions.ts"]);
    const offenders: string[] = [];
    for (const file of sourceFiles(SRC_DIR)) {
      const contents = readFileSync(file, "utf8");
      if (!/^\s*["']use server["'];/m.test(contents)) continue;
      const relative = file.replace(SRC_DIR, "");
      if (publicByDesign.has(relative)) continue;
      if (!/requireAdmin\(|requireUser\(/.test(contents)) offenders.push(relative);
    }
    expect(offenders.sort()).toEqual([]);
  });
});
