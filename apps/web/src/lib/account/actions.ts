/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { writeAudit } from "@/lib/audit";
import { getAuth } from "@/lib/auth";
import { requireUser } from "@/lib/session";

export interface ChangePasswordState {
  error: string | null;
}

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "请输入当前密码"),
    newPassword: z.string().min(8, "新密码至少 8 位").max(128, "新密码过长"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "两次输入的新密码不一致",
    path: ["confirmPassword"],
  });

export async function changePasswordAction(
  _previous: ChangePasswordState,
  formData: FormData,
): Promise<ChangePasswordState> {
  const user = await requireUser();
  const parsed = changePasswordSchema.safeParse({
    currentPassword: field(formData, "currentPassword"),
    newPassword: field(formData, "newPassword"),
    confirmPassword: field(formData, "confirmPassword"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "输入有误" };
  }

  const auth = getAuth();
  try {
    await auth.api.changePassword({
      body: {
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
        revokeOtherSessions: true,
      },
      headers: await headers(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (message.includes("password") || message.includes("credential")) {
      return { error: "当前密码不正确。" };
    }
    return { error: "修改失败，请稍后重试。" };
  }

  // changePassword re-issues a fresh session cookie; drop all sessions so the user is really signed out.
  const context = await auth.$context;
  await context.internalAdapter.deleteUserSessions(user.id);

  await writeAudit({
    actorId: user.id,
    action: "account.password_change",
    targetType: "user",
    targetId: user.id,
    diff: { revokedAllSessions: true },
  });

  redirect("/login?password_changed=1");
}
