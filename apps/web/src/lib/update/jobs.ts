/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";

import {
  and,
  desc,
  eq,
  inArray,
  isUpdatePolicy,
  setting,
  sql,
  updateJob,
  type UpdatePolicy,
} from "@qingjian/core";

import { getDb } from "@/lib/db";
import { APP_VERSION } from "@/lib/version";

import { isNewerVersion } from "./semver";

export type UpdateJobStatus = "pending" | "running" | "succeeded" | "failed" | "cancelled";

export interface UpdateJobView {
  id: string;
  targetVersion: string;
  status: UpdateJobStatus;
  log: string | null;
  createdAt: Date;
  startedAt: Date | null;
  finishedAt: Date | null;
}

const VERSION_PATTERN = /^[0-9A-Za-z][0-9A-Za-z._-]{0,39}$/;

const jobColumns = {
  id: updateJob.id,
  targetVersion: updateJob.targetVersion,
  status: updateJob.status,
  log: updateJob.log,
  createdAt: updateJob.createdAt,
  startedAt: updateJob.startedAt,
  finishedAt: updateJob.finishedAt,
};

function toJobView(row: {
  id: string;
  targetVersion: string;
  status: string;
  log: string | null;
  createdAt: Date;
  startedAt: Date | null;
  finishedAt: Date | null;
}): UpdateJobView {
  return { ...row, status: row.status as UpdateJobStatus };
}

export async function listRecentUpdateJobs(limit = 5): Promise<UpdateJobView[]> {
  const rows = await getDb()
    .select(jobColumns)
    .from(updateJob)
    .orderBy(desc(updateJob.createdAt))
    .limit(limit);
  return rows.map(toJobView);
}

export async function getActiveUpdateJob(): Promise<UpdateJobView | null> {
  const rows = await getDb()
    .select(jobColumns)
    .from(updateJob)
    .where(inArray(updateJob.status, ["pending", "running"]))
    .orderBy(desc(updateJob.createdAt))
    .limit(1);
  return rows[0] ? toJobView(rows[0]) : null;
}

export async function requestUpdateJob(input: {
  targetVersion: string;
  requestedBy: string | null;
}): Promise<{ ok: true; jobId: string } | { ok: false; error: string }> {
  const targetVersion = input.targetVersion.trim().replace(/^v/i, "");
  if (!VERSION_PATTERN.test(targetVersion)) {
    return { ok: false, error: "目标版本号无效。" };
  }
  if (!isNewerVersion(targetVersion, APP_VERSION)) {
    return { ok: false, error: `目标版本必须高于当前版本 v${APP_VERSION}。` };
  }

  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('update_job:request')::bigint)`);
    const active = await tx
      .select({ id: updateJob.id })
      .from(updateJob)
      .where(inArray(updateJob.status, ["pending", "running"]));
    if (active[0]) {
      return {
        ok: false as const,
        error: "已有待执行或执行中的更新请求，请等待完成或先取消。",
      };
    }
    const jobId = randomUUID();
    await tx.insert(updateJob).values({
      id: jobId,
      requestedBy: input.requestedBy,
      targetVersion,
      status: "pending",
    });
    return { ok: true as const, jobId };
  });
}

export async function cancelUpdateJob(jobId: string): Promise<boolean> {
  const rows = await getDb()
    .update(updateJob)
    .set({ status: "cancelled", finishedAt: new Date() })
    .where(and(eq(updateJob.id, jobId), eq(updateJob.status, "pending")))
    .returning({ id: updateJob.id });
  return rows.length > 0;
}

export async function getUpdatePolicy(): Promise<UpdatePolicy> {
  const rows = await getDb()
    .select({ value: setting.value })
    .from(setting)
    .where(eq(setting.key, "update.policy"));
  const policy = (rows[0]?.value as { policy?: string } | undefined)?.policy;
  return isUpdatePolicy(policy) ? policy : "manual";
}

export async function saveUpdatePolicy(policy: UpdatePolicy, updatedBy: string): Promise<void> {
  const now = new Date();
  await getDb()
    .insert(setting)
    .values({ key: "update.policy", value: { policy }, updatedBy, updatedAt: now })
    .onConflictDoUpdate({
      target: setting.key,
      set: { value: { policy }, updatedBy, updatedAt: now },
    });
}
