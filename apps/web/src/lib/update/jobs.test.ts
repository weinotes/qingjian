/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

const envFile = fileURLToPath(new URL("../../../../../.env", import.meta.url));
if (!process.env.DATABASE_URL && existsSync(envFile)) {
  process.loadEnvFile(envFile);
}
process.env.APP_VERSION = "0.2.0";

const { eq, updateJob, user } = await import("@qingjian/core");
const { getDb } = await import("@/lib/db");
const { APP_VERSION } = await import("@/lib/version");
const { cancelUpdateJob, listRecentUpdateJobs, requestUpdateJob } = await import("./jobs");

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("update job requests", () => {
  const actorId = randomUUID();
  const createdJobIds: string[] = [];

  function bumpMinor(version: string): string {
    const parts = version.replace(/^v/i, "").split(".").map((part) => Number.parseInt(part, 10) || 0);
    return `${parts[0] ?? 0}.${(parts[1] ?? 0) + 1}.0`;
  }

  beforeAll(async () => {
    await getDb().insert(user).values({
      id: actorId,
      name: "更新测试管理员",
      email: `update-job-${actorId.slice(0, 8)}@example.test`,
    });
  });

  afterEach(async () => {
    const db = getDb();
    for (const id of createdJobIds.splice(0)) {
      await db.delete(updateJob).where(eq(updateJob.id, id));
    }
  });

  afterAll(async () => {
    const db = getDb();
    await db.delete(updateJob).where(eq(updateJob.requestedBy, actorId));
    await db.delete(user).where(eq(user.id, actorId));
  });

  it("rejects invalid or non-newer target versions", async () => {
    const invalid = await requestUpdateJob({ targetVersion: "not a version!", requestedBy: actorId });
    expect(invalid.ok).toBe(false);
    const same = await requestUpdateJob({ targetVersion: APP_VERSION, requestedBy: actorId });
    expect(same.ok).toBe(false);
    const older = await requestUpdateJob({ targetVersion: "0.1.0", requestedBy: actorId });
    expect(older.ok).toBe(false);
  });

  it("creates at most one active request and allows cancelling pending jobs", async () => {
    const target = bumpMinor(APP_VERSION);
    const first = await requestUpdateJob({ targetVersion: `v${target}`, requestedBy: actorId });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    createdJobIds.push(first.jobId);

    const duplicate = await requestUpdateJob({ targetVersion: target, requestedBy: actorId });
    expect(duplicate.ok).toBe(false);

    const jobs = await listRecentUpdateJobs(5);
    expect(jobs.some((job) => job.id === first.jobId && job.status === "pending")).toBe(true);

    expect(await cancelUpdateJob(first.jobId)).toBe(true);
    expect(await cancelUpdateJob(first.jobId)).toBe(false);

    const afterCancel = await requestUpdateJob({ targetVersion: target, requestedBy: actorId });
    expect(afterCancel.ok).toBe(true);
    if (afterCancel.ok) createdJobIds.push(afterCancel.jobId);
  });
});
