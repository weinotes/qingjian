/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const SRC_DIR = fileURLToPath(new URL("../..", import.meta.url));

function sourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry.startsWith(".")) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) files.push(...sourceFiles(path));
    else if (/\.tsx?$/.test(entry)) files.push(path);
  }
  return files;
}

describe("client component boundaries", () => {
  it("never imports runtime values from the @qingjian/core root barrel", () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(SRC_DIR)) {
      const contents = readFileSync(file, "utf8");
      if (!/^\s*["']use client["']/.test(contents)) continue;
      const imports = contents.match(/^import\b[^;]*?from\s+"@qingjian\/core";?/gm) ?? [];
      for (const statement of imports) {
        if (!/^import\s+type\b/.test(statement)) offenders.push(file);
      }
    }
    // The root barrel re-exports the postgres driver and nodemailer, which break
    // the browser bundle. Type-only imports and "@qingjian/core/domain" are fine.
    expect(offenders.map((file) => file.replace(SRC_DIR, "")).sort()).toEqual([]);
  });
});
