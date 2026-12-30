/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { eq, member, memberAttachment, sql, user as userTable } from "@qingjian/core";

import { writeAudit } from "@/lib/audit";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { discardMedia } from "@/lib/media-store";
import { getRolesForUser, requireUser } from "@/lib/session";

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

export interface DeleteAccountState {
  error: string | null;
}

const deleteAccountSchema = z.object({
  password: z.string().min(1, "请输入当前密码"),
  confirm: z.string(),
});

export async function deleteOwnAccountAction(
  _previous: DeleteAccountState,
  formData: FormData,
): Promise<DeleteAccountState> {
  const currentUser = await requireUser();
  const parsed = deleteAccountSchema.safeParse({
    password: field(formData, "password"),
    confirm: field(formData, "confirm").trim(),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "输入有误" };
  }
  if (parsed.data.confirm !== "注销") {
    return { error: "请输入「注销」确认操作。" };
  }

  const roles = await getRolesForUser(currentUser.id);
  if (roles.length > 0) {
    return {
      error: "管理员账号不能自助注销，请先由其他管理员在「管理员与角色」中移除后台角色后再操作。",
    };
  }

  const auth = getAuth();
  try {
    await auth.api.verifyPassword({
      body: { password: parsed.data.password },
      headers: await headers(),
    });
  } catch {
    return { error: "当前密码不正确。" };
  }

  const db = getDb();
  const attachments = await db
    .select({ mediaId: memberAttachment.mediaId })
    .from(memberAttachment)
    .where(eq(memberAttachment.userId, currentUser.id));

  await writeAudit({
    actorId: currentUser.id,
    action: "account.self_delete",
    targetType: "user",
    targetId: currentUser.id,
    diff: { email: currentUser.email, attachments: attachments.length },
  });

  try {
    await db.transaction(async (tx) => {
      // Keep the membership archive for history but unbind it from the deleted login account.
      await tx
        .update(member)
        .set({
          userId: null,
          email: sql`coalesce(${member.email}, ${currentUser.email})`,
          updatedAt: new Date(),
        })
        .where(eq(member.userId, currentUser.id));
      await tx.delete(userTable).where(eq(userTable.id, currentUser.id));
    });
  } catch (error) {
    console.error("Self account deletion failed", currentUser.id, error);
    return { error: "注销失败，请稍后重试。" };
  }

  await Promise.all(
    attachments.map((item) =>
      discardMedia(item.mediaId).catch((error) => {
        console.error("Discard attachment media failed", item.mediaId, error);
      }),
    ),
  );

  redirect("/login?account_deleted=1");
}
