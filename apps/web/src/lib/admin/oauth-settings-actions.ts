/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { eq, sealPaymentConfig, setting } from "@qingjian/core";

import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { getOauthProvider, getStoredOauthCredentials, isOauthProviderId } from "@/lib/oauth/config";
import { settingsSecret } from "@/lib/payments/config";
import { requireAdmin } from "@/lib/session";

export interface OauthSettingsState {
  error: string | null;
  saved: boolean;
}

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function saveOauthSettingsAction(
  _previous: OauthSettingsState,
  formData: FormData,
): Promise<OauthSettingsState> {
  const session = await requireAdmin("settings.manage");
  const providerId = field(formData, "providerId").trim();
  if (!isOauthProviderId(providerId)) {
    return { error: "不支持的登录渠道。", saved: false };
  }
  const secret = settingsSecret();
  if (!secret) {
    return {
      error: "服务端未配置 BETTER_AUTH_SECRET，无法保存第三方登录配置。",
      saved: false,
    };
  }

  const existing = await getStoredOauthCredentials(providerId);
  const appId = field(formData, "appId").trim();
  const appSecret = field(formData, "appSecret").trim() || existing?.appSecret || "";
  const enabled = formData.get("enabled") === "on";
  if (appId.length > 200 || appSecret.length > 200) {
    return { error: "AppID 或 AppSecret 过长。", saved: false };
  }
  if (enabled && (!appId || !appSecret)) {
    return { error: "启用前请填写 AppID 与 AppSecret（QQ 为 AppKey）。", saved: false };
  }

  const hasAny = Boolean(appId || appSecret);
  const sealed = hasAny ? sealPaymentConfig({ appId, appSecret }, secret) : null;
  const provider = getOauthProvider(providerId);
  const now = new Date();
  const value = { enabled, sealed };

  await getDb()
    .insert(setting)
    .values({ key: provider.settingKey, value, updatedBy: session.user.id, updatedAt: now })
    .onConflictDoUpdate({
      target: setting.key,
      set: { value, updatedBy: session.user.id, updatedAt: now },
    });

  await writeAudit({
    actorId: session.user.id,
    action: "oauth.settings_update",
    targetType: "setting",
    targetId: provider.settingKey,
    diff: { provider: providerId, enabled, appId: appId || null, configured: Boolean(sealed) },
  });

  revalidatePath("/admin/oauth");
  revalidatePath("/login");
  return { error: null, saved: true };
}

export async function clearOauthSettingsAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("settings.manage");
  const providerId = field(formData, "providerId").trim();
  if (!isOauthProviderId(providerId)) redirect("/admin/oauth");
  const provider = getOauthProvider(providerId);

  await getDb().delete(setting).where(eq(setting.key, provider.settingKey));
  await writeAudit({
    actorId: session.user.id,
    action: "oauth.settings_clear",
    targetType: "setting",
    targetId: provider.settingKey,
    diff: { provider: providerId },
  });

  revalidatePath("/admin/oauth");
  revalidatePath("/login");
  redirect(`/admin/oauth?ok=cleared&provider=${providerId}`);
}
