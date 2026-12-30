/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { resolveEmailConfig } from "@qingjian/core";

import { getAuth } from "./auth";

export async function logout() {
  await getAuth().api.signOut({ headers: await headers() });
  redirect("/login");
}

export interface PasswordResetRequestState {
  error: string | null;
  sent: boolean;
}

const resetEmailSchema = z.string().trim().email("请输入有效的邮箱地址");

export async function requestPasswordResetAction(
  _previous: PasswordResetRequestState,
  formData: FormData,
): Promise<PasswordResetRequestState> {
  const rawEmail = formData.get("email");
  const parsed = resetEmailSchema.safeParse(typeof rawEmail === "string" ? rawEmail : "");
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "请输入有效的邮箱地址", sent: false };
  }
  if (!resolveEmailConfig()) {
    return {
      error: "本站尚未配置邮件发送服务（SMTP），无法通过邮件重置密码。请联系秘书处管理员协助重置。",
      sent: false,
    };
  }
  try {
    await getAuth().api.requestPasswordReset({
      body: { email: parsed.data, redirectTo: "/reset-password" },
    });
  } catch (error) {
    console.error("Request password reset failed", error);
    return { error: "发送失败，请稍后重试。", sent: false };
  }
  return { error: null, sent: true };
}
