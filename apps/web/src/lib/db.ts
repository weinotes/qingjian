/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { parseServerEnv } from "@qingjian/config";
import { createDb, type Database } from "@qingjian/core";

const globalForDb = globalThis as unknown as {
  __qingjianDb?: { db: Database; close: () => Promise<void> };
};

export function getDb(): Database {
  if (!globalForDb.__qingjianDb) {
    const env = parseServerEnv();
    const { db, close } = createDb(env.DATABASE_URL);
    globalForDb.__qingjianDb = { db, close };
  }
  return globalForDb.__qingjianDb.db;
}

export async function closeDb(): Promise<void> {
  if (globalForDb.__qingjianDb) {
    const { close } = globalForDb.__qingjianDb;
    globalForDb.__qingjianDb = undefined;
    await close();
  }
}
