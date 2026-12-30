/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { isUpdatePolicy } from "@qingjian/core";

import { writeAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/session";
import { clearUpdateCheckCache } from "@/lib/update/check";
import { cancelUpdateJob, requestUpdateJob, saveUpdatePolicy } from "@/lib/update/jobs";

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function refreshUpdateCheckAction(): Promise<void> {
  await requireAdmin("settings.manage");
  clearUpdateCheckCache();
  revalidatePath("/admin/updates");
}

export async function requestUpdateAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("settings.manage");
  const targetVersion = field(formData, "targetVersion");
  const result = await requestUpdateJob({
    targetVersion,
    requestedBy: session.user.id,
  });
  if (!result.ok) {
    redirect(`/admin/updates?error=${encodeURIComponent(result.error)}`);
  }
  await writeAudit({
    actorId: session.user.id,
    action: "system.update_request",
    targetType: "update_job",
    targetId: result.jobId,
    diff: { targetVersion },
  });
  revalidatePath("/admin/updates");
  redirect("/admin/updates?requested=1");
}

export async function cancelUpdateRequestAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("settings.manage");
  const jobId = field(formData, "jobId").trim();
  if (!jobId) redirect("/admin/updates");
  const cancelled = await cancelUpdateJob(jobId);
  if (cancelled) {
    await writeAudit({
      actorId: session.user.id,
      action: "system.update_cancel",
      targetType: "update_job",
      targetId: jobId,
      diff: null,
    });
  }
  revalidatePath("/admin/updates");
  redirect(cancelled ? "/admin/updates?cancelled=1" : "/admin/updates");
}

export async function saveUpdatePolicyAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("settings.manage");
  const rawPolicy = field(formData, "policy").trim();
  if (!isUpdatePolicy(rawPolicy)) {
    redirect("/admin/updates?error=" + encodeURIComponent("更新策略无效。"));
  }
  await saveUpdatePolicy(rawPolicy, session.user.id);
  await writeAudit({
    actorId: session.user.id,
    action: "system.update_policy",
    targetType: "setting",
    targetId: "update.policy",
    diff: { policy: rawPolicy },
  });
  revalidatePath("/admin/updates");
  redirect("/admin/updates?policy_saved=1");
}
