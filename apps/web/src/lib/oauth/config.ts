/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { eq, openPaymentConfig, setting } from "@qingjian/core";

import { getDb } from "@/lib/db";
import { settingsSecret } from "@/lib/payments/config";

import type { OauthCredentials } from "./providers";

export const OAUTH_PROVIDERS = [
  { id: "wechat", label: "微信登录", settingKey: "oauth.wechat" },
  { id: "qq", label: "QQ 登录", settingKey: "oauth.qq" },
] as const;

export type OauthProviderId = (typeof OAUTH_PROVIDERS)[number]["id"];

interface StoredOauthSetting {
  enabled?: boolean;
  sealed?: string | null;
}

export interface OauthAdminState {
  id: OauthProviderId;
  label: string;
  enabled: boolean;
  appId: string;
  hasAppSecret: boolean;
}

export interface EnabledOauthProvider {
  id: OauthProviderId;
  label: string;
}

export function isOauthProviderId(value: string): value is OauthProviderId {
  return OAUTH_PROVIDERS.some((item) => item.id === value);
}

export function getOauthProvider(providerId: OauthProviderId) {
  const provider = OAUTH_PROVIDERS.find((item) => item.id === providerId);
  if (!provider) throw new Error(`Unknown OAuth provider: ${providerId}`);
  return provider;
}

async function readStoredSetting(settingKey: string): Promise<StoredOauthSetting | null> {
  try {
    const rows = await getDb()
      .select({ value: setting.value })
      .from(setting)
      .where(eq(setting.key, settingKey));
    if (rows.length === 0) return null;
    return (rows[0]?.value ?? null) as StoredOauthSetting | null;
  } catch {
    return null;
  }
}

function resolveCredentials(stored: StoredOauthSetting | null): OauthCredentials | null {
  if (!stored || stored.enabled !== true) return null;
  const secret = settingsSecret();
  if (!secret) return null;
  const config = openPaymentConfig<Partial<OauthCredentials>>(stored.sealed, secret);
  if (!config) return null;
  const appId = config.appId?.trim() ?? "";
  const appSecret = config.appSecret?.trim() ?? "";
  if (!appId || !appSecret) return null;
  return { appId, appSecret };
}

export async function getOauthAdminStates(): Promise<OauthAdminState[]> {
  const states: OauthAdminState[] = [];
  for (const provider of OAUTH_PROVIDERS) {
    const stored = await readStoredSetting(provider.settingKey);
    const credentials = resolveCredentials(stored);
    const secret = settingsSecret();
    const rawConfig =
      stored && secret
        ? openPaymentConfig<Partial<OauthCredentials>>(stored.sealed, secret)
        : null;
    states.push({
      id: provider.id,
      label: provider.label,
      enabled: stored?.enabled === true && credentials !== null,
      appId: rawConfig?.appId?.trim() ?? "",
      hasAppSecret: Boolean(rawConfig?.appSecret?.trim()),
    });
  }
  return states;
}

/** Providers that are enabled and fully configured, shown on the login page. */
export async function getEnabledOauthProviders(): Promise<EnabledOauthProvider[]> {
  const enabled: EnabledOauthProvider[] = [];
  for (const provider of OAUTH_PROVIDERS) {
    const stored = await readStoredSetting(provider.settingKey);
    if (resolveCredentials(stored)) {
      enabled.push({ id: provider.id, label: provider.label });
    }
  }
  return enabled;
}

export async function getOauthCredentials(
  providerId: OauthProviderId,
): Promise<OauthCredentials | null> {
  const provider = getOauthProvider(providerId);
  const stored = await readStoredSetting(provider.settingKey);
  return resolveCredentials(stored);
}

export async function getStoredOauthCredentials(
  providerId: OauthProviderId,
): Promise<OauthCredentials | null> {
  const provider = getOauthProvider(providerId);
  const stored = await readStoredSetting(provider.settingKey);
  const secret = settingsSecret();
  if (!stored || !secret) return null;
  const config = openPaymentConfig<Partial<OauthCredentials>>(stored.sealed, secret);
  if (!config) return null;
  return {
    appId: config.appId?.trim() ?? "",
    appSecret: config.appSecret?.trim() ?? "",
  };
}

export async function loadEnabledOauthCredentials(): Promise<{
  wechat?: OauthCredentials;
  qq?: OauthCredentials;
}> {
  const result: { wechat?: OauthCredentials; qq?: OauthCredentials } = {};
  for (const provider of OAUTH_PROVIDERS) {
    const credentials = await getOauthCredentials(provider.id);
    if (credentials) result[provider.id] = credentials;
  }
  return result;
}
