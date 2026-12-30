#!/usr/bin/env node
/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 *
 * Host-side update agent. Claims one pending `update_job` row (created from
 * the admin console), runs deploy/scripts/upgrade.sh and records the outcome
 * back into the database. Designed to be triggered by a systemd timer.
 */

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import postgres from "postgres";

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const envFile = join(ROOT_DIR, ".env");
if (!process.env.DATABASE_URL && existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const MAX_LOG_CHARS = 20000;

function runUpgrade(scriptPath) {
  return new Promise((done) => {
    const child = spawn("bash", [scriptPath], { cwd: ROOT_DIR, env: process.env });
    let output = "";
    const append = (chunk) => {
      output += chunk.toString();
      if (output.length > MAX_LOG_CHARS) output = output.slice(-MAX_LOG_CHARS);
    };
    child.stdout.on("data", append);
    child.stderr.on("data", append);
    child.on("error", (error) => {
      done({ ok: false, output: `${output}\n${error.message}` });
    });
    child.on("close", (code, signal) => {
      done({
        ok: code === 0,
        output: `${output}\n[upgrade exit code=${code ?? "null"} signal=${signal ?? "none"}]`,
      });
    });
  });
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("[updater] DATABASE_URL is required");
    process.exit(1);
  }
  const scriptPath = process.env.UPDATER_SCRIPT?.trim()
    ? resolve(ROOT_DIR, process.env.UPDATER_SCRIPT.trim())
    : join(ROOT_DIR, "deploy/scripts/upgrade.sh");
  if (!existsSync(scriptPath)) {
    console.error(`[updater] upgrade script not found: ${scriptPath}`);
    process.exit(1);
  }

  const sql = postgres(databaseUrl, { max: 1, onnotice: () => {} });
  try {
    const claimed = await sql`
      with next_job as (
        select id from "update_job"
        where status = 'pending'
        order by created_at asc
        limit 1
        for update skip locked
      )
      update "update_job" as job
      set status = 'running', started_at = now()
      from next_job
      where job.id = next_job.id
      returning job.id, job.target_version
    `;
    if (claimed.length === 0) {
      console.log(JSON.stringify({ event: "updater_idle" }));
      return;
    }

    const job = claimed[0];
    console.log(
      JSON.stringify({
        event: "update_job_started",
        jobId: job.id,
        targetVersion: job.target_version,
        script: scriptPath,
      }),
    );

    const outcome = await runUpgrade(scriptPath);
    const finalStatus = outcome.ok ? "succeeded" : "failed";
    await sql`
      update "update_job"
      set status = ${finalStatus}, log = ${outcome.output.slice(-MAX_LOG_CHARS)}, finished_at = now()
      where id = ${job.id}
    `;
    console.log(
      JSON.stringify({
        event: "update_job_finished",
        jobId: job.id,
        targetVersion: job.target_version,
        status: finalStatus,
      }),
    );
    if (!outcome.ok) process.exitCode = 1;
  } finally {
    await sql.end({ timeout: 3 }).catch(() => {});
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
