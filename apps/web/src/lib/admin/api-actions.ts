/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { eq, setting } from "@qingjian/core";

import { getApiTokenRecord } from "@/lib/api/auth";
import { generateApiToken, hashApiToken } from "@/lib/api/token";
import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export interface ApiTokenActionState {
  error: string | null;
  token: string | null;
}

export async function rotateApiTokenAction(): Promise<ApiTokenActionState> {
  const session = await requireAdmin("settings.manage");
  const token = generateApiToken();
  const now = new Date();
  try {
    const value = {
      hash: hashApiToken(token),
      prefix: token.slice(0, 10),
      createdAt: now.toISOString(),
      revoked: false,
    };
    await getDb()
      .insert(setting)
      .values({ key: "api.token", value, updatedBy: session.user.id, updatedAt: now })
      .onConflictDoUpdate({
        target: setting.key,
        set: { value, updatedBy: session.user.id, updatedAt: now },
      });
  } catch {
    return { error: "生成令牌失败，请稍后重试。", token: null };
  }

  await writeAudit({
    actorId: session.user.id,
    action: "api.token_rotate",
    targetType: "setting",
    targetId: "api.token",
    diff: { prefix: token.slice(0, 10) },
  });

  revalidatePath("/admin/api");
  return { error: null, token };
}

export async function revokeApiTokenAction(): Promise<void> {
  const session = await requireAdmin("settings.manage");
  const record = await getApiTokenRecord();
  if (record?.hash) {
    const now = new Date();
    const value = { ...record, revoked: true };
    await getDb()
      .update(setting)
      .set({ value, updatedBy: session.user.id, updatedAt: now })
      .where(eq(setting.key, "api.token"));
    await writeAudit({
      actorId: session.user.id,
      action: "api.token_revoke",
      targetType: "setting",
      targetId: "api.token",
      diff: { prefix: record.prefix ?? null },
    });
  }
  revalidatePath("/admin/api");
  redirect("/admin/api");
}
