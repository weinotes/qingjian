#!/usr/bin/env node
/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 *
 * Upgrade smoke test: builds a throwaway database (or isolated schema when the
 * role cannot create databases) from the v0.2.0 schema (migrations up to 0013),
 * seeds representative data, applies the remaining migrations and asserts rows
 * are preserved and new capabilities work.
 */

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MIGRATIONS_DIR = join(ROOT_DIR, "drizzle");
const CUTOFF_TAG = process.env.UPGRADE_FROM_TAG || "0013_financial_uniqueness";

const envFile = resolve(ROOT_DIR, "../../.env");
if (!process.env.DATABASE_URL && existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

function fail(message) {
  console.error(`[upgrade-smoke] FAIL: ${message}`);
  throw new Error(message);
}

function assertEqual(actual, expected, label) {
  if (actual !== expected) fail(`${label}: expected ${expected}, got ${actual}`);
}

function writeMigrationSlice(targetDir, journal, entries, rewritePublic) {
  mkdirSync(join(targetDir, "meta"), { recursive: true });
  for (const entry of entries) {
    let sqlText = readFileSync(join(MIGRATIONS_DIR, `${entry.tag}.sql`), "utf8");
    if (rewritePublic) sqlText = sqlText.replaceAll('"public".', "");
    writeFileSync(join(targetDir, `${entry.tag}.sql`), sqlText);
  }
  writeFileSync(
    join(targetDir, "meta", "_journal.json"),
    JSON.stringify({ ...journal, entries }, null, 2),
  );
}

async function main() {
  const baseUrl = process.env.DATABASE_URL;
  if (!baseUrl) fail("DATABASE_URL is required");

  const journal = JSON.parse(readFileSync(join(MIGRATIONS_DIR, "meta", "_journal.json"), "utf8"));
  const cutoffIndex = journal.entries.findIndex((entry) => entry.tag === CUTOFF_TAG);
  if (cutoffIndex < 0) fail(`Cutoff migration ${CUTOFF_TAG} not found in journal`);
  const oldEntries = journal.entries.slice(0, cutoffIndex + 1);
  const newEntries = journal.entries.slice(cutoffIndex + 1);
  if (newEntries.length === 0) fail("No migrations after the cutoff tag to verify");

  const tempFolder = mkdtempSync(join(tmpdir(), "qingjian-upgrade-"));
  const suffix = `${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
  let client = null;
  let admin = null;
  let mode = "database";
  let tempDb = null;
  let tempSchema = null;
  let metaSchema = "drizzle";

  try {
    const probe = postgres(baseUrl, { max: 1, onnotice: () => {} });
    tempDb = `qingjian_upgrade_${suffix}`;
    try {
      await probe.unsafe(`create database "${tempDb}"`);
      admin = probe;
      const tempUrl = new URL(baseUrl);
      tempUrl.pathname = `/${tempDb}`;
      client = postgres(tempUrl.toString(), { max: 1, onnotice: () => {} });
    } catch (error) {
      await probe.end({ timeout: 2 }).catch(() => {});
      if (error?.code !== "42501") throw error;
      // No CREATEDB privilege: fall back to an isolated schema with rewritten
      // unqualified table references (only FK clauses hardcode "public".).
      mode = "schema";
      tempSchema = `upgrade_smoke_${suffix}`;
      metaSchema = `${tempSchema}_meta`;
      admin = null;
      client = postgres(baseUrl, { max: 1, onnotice: () => {} });
      await client.unsafe(`create schema "${tempSchema}"`);
      await client.unsafe(`set search_path to "${tempSchema}"`);
    }

    const oldDir = join(tempFolder, "old");
    const fullDir = join(tempFolder, "full");
    const rewritePublic = mode === "schema";
    writeMigrationSlice(oldDir, journal, oldEntries, rewritePublic);
    writeMigrationSlice(fullDir, journal, journal.entries, rewritePublic);

    const db = drizzle(client);
    const migrateOptions = { migrationsSchema: metaSchema };

    // 1. Apply the old schema.
    await migrate(db, { migrationsFolder: oldDir, ...migrateOptions });

    // 2. Seed representative data on the old schema.
    await client`
      insert into "user" ("id", "name", "email")
      values ('u1', '升级样本', 'upgrade-smoke@example.test')
    `;
    await client`
      insert into "member_type" ("id", "name", "code", "fee_amount", "duration_months")
      values ('mt1', '普通会员', 'regular', 20000, 12)
    `;
    await client`
      insert into "member" (
        "id", "user_id", "member_no", "member_type_id", "name", "status",
        "valid_from", "valid_until", "joined_at"
      ) values (
        'm1', 'u1', 'QJ-2026-0001', 'mt1', '升级样本', 'active',
        '2026-01-01', '2026-12-31', '2026-01-01'
      )
    `;
    await client`
      insert into "fee_order" (
        "id", "order_no", "member_id", "user_id", "member_type_id", "purpose",
        "period_start", "period_end", "amount", "status", "paid_at"
      ) values (
        'fo1', 'QJ20260101-ABC123', 'm1', 'u1', 'mt1', 'renewal',
        '2026-01-01', '2026-12-31', 20000, 'paid', now()
      )
    `;
    await client`
      insert into "payment" (
        "id", "order_id", "channel", "channel_trade_no", "amount", "status", "paid_at"
      ) values ('pay1', 'fo1', 'bank_transfer', 'BT-QJ20260101-ABC123', 20000, 'paid', now())
    `;
    await client`
      insert into "activity" (
        "id", "slug", "title", "status", "capacity", "waitlist_enabled", "member_only", "fee_amount"
      ) values ('act1', 'upgrade-activity', '升级活动', 'published', 10, true, false, 5000)
    `;
    await client`
      insert into "activity_registration" ("id", "activity_id", "user_id", "form_data", "status")
      values ('reg1', 'act1', 'u1', '{"name":"升级样本"}'::jsonb, 'confirmed')
    `;
    await client`
      insert into "post" ("id", "title", "slug", "content", "status", "visibility", "published_at")
      values ('p1', '升级公告', 'upgrade-post', '# 你好', 'published', 'public', now())
    `;
    await client`
      insert into "notification" ("id", "user_id", "type", "title", "body")
      values ('n1', 'u1', 'system', '系统消息', 'hello')
    `;

    const tables = [
      "user",
      "member_type",
      "member",
      "fee_order",
      "payment",
      "activity",
      "activity_registration",
      "post",
      "notification",
    ];
    const readCounts = async () => {
      const counts = {};
      for (const table of tables) {
        const rows = await client.unsafe(`select count(*)::int as c from "${table}"`);
        counts[table] = Number(rows[0].c);
      }
      return counts;
    };
    const before = await readCounts();

    // 3. Apply the remaining migrations on top of the seeded old schema.
    await migrate(db, { migrationsFolder: fullDir, ...migrateOptions });

    const after = await readCounts();
    for (const table of tables) {
      assertEqual(after[table], before[table], `row count ${table}`);
    }

    // 4. Verify new capabilities land correctly.
    const schemaName = mode === "schema" ? tempSchema : "public";
    const twoFactorColumn = await client`
      select column_name from information_schema.columns
      where table_schema = ${schemaName} and table_name = 'user' and column_name = 'two_factor_enabled'
    `;
    assertEqual(twoFactorColumn.length, 1, "user.two_factor_enabled column");

    const twoFactorTable = await client`
      select table_name from information_schema.tables
      where table_schema = ${schemaName} and table_name = 'two_factor'
    `;
    assertEqual(twoFactorTable.length, 1, "two_factor table");

    await client`
      update "activity_registration" set status = 'pending_payment' where id = 'reg1'
    `;
    await client`
      insert into "two_factor" ("id", "user_id", "secret", "backup_codes")
      values ('tf1', 'u1', 'encrypted-secret', 'encrypted-codes')
    `;

    console.log(
      JSON.stringify({
        event: "upgrade_smoke_ok",
        mode,
        from: CUTOFF_TAG,
        appliedAfterCutoff: newEntries.map((entry) => entry.tag),
        preservedRows: before,
      }),
    );
  } finally {
    if (client) await client.end({ timeout: 2 }).catch(() => {});
    if (mode === "schema" && tempSchema) {
      const dropper = postgres(baseUrl, { max: 1, onnotice: () => {} });
      await dropper.unsafe(`drop schema if exists "${tempSchema}" cascade`).catch(() => {});
      await dropper.unsafe(`drop schema if exists "${metaSchema}" cascade`).catch(() => {});
      await dropper.end({ timeout: 2 }).catch(() => {});
    }
    if (mode === "database" && admin && tempDb) {
      await admin.unsafe(`drop database if exists "${tempDb}" with (force)`).catch(() => {});
    }
    if (admin) await admin.end({ timeout: 2 }).catch(() => {});
    rmSync(tempFolder, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(`[upgrade-smoke] ${error instanceof Error ? error.stack ?? error.message : String(error)}`);
  process.exit(1);
});
