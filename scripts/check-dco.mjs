#!/usr/bin/env node
/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { execFileSync } from "node:child_process";

const [base, head = "HEAD"] = process.argv.slice(2);
if (!base) {
  console.error("Usage: node scripts/check-dco.mjs <base-sha> [head-sha]");
  process.exit(2);
}

const commits = execFileSync("git", ["rev-list", "--no-merges", `${base}..${head}`], {
  encoding: "utf8",
})
  .trim()
  .split("\n")
  .filter(Boolean);

const missing = [];
for (const commit of commits) {
  const message = execFileSync("git", ["log", "-1", "--format=%B", commit], {
    encoding: "utf8",
  });
  if (!/^Signed-off-by:\s+.+\s+<[^>]+>$/m.test(message)) {
    const subject = execFileSync("git", ["log", "-1", "--format=%s", commit], {
      encoding: "utf8",
    }).trim();
    missing.push(`${commit.slice(0, 12)} ${subject}`);
  }
}

if (missing.length > 0) {
  console.error("Commits missing DCO Signed-off-by:");
  for (const commit of missing) console.error(`- ${commit}`);
  console.error("Use `git commit -s` and amend or rebase before merging.");
  process.exit(1);
}

console.log(`DCO check passed for ${commits.length} commit(s).`);
