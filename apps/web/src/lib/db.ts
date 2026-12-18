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
