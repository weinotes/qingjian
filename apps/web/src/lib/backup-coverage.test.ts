/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const schemaPath = fileURLToPath(new URL("../../../../packages/core/src/db/schema.ts", import.meta.url));
const backupPath = fileURLToPath(
  new URL("../app/admin/backup/export/route.ts", import.meta.url),
);

const AUTH_ONLY_TABLES = new Set(["session", "account", "verification"]);

describe("JSON backup coverage", () => {
  it("includes every business table except intentionally omitted auth tables", () => {
    const schema = readFileSync(schemaPath, "utf8");
    const backup = readFileSync(backupPath, "utf8");
    const tables = [...schema.matchAll(/export const (\w+) = pgTable\("([^"]+)"/g)]
      .map((match) => ({ exportName: match[1] ?? "", tableName: match[2] ?? "" }))
      .filter((entry) => !AUTH_ONLY_TABLES.has(entry.tableName));

    const missing = tables
      .filter((entry) => !backup.includes(`.from(${entry.exportName})`))
      .map((entry) => entry.tableName)
      .sort();

    expect(missing).toEqual([]);
  });
});
