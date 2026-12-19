/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  eq,
  resolveAlipayConfig,
  resolveAlipayStored,
  resolveWechatPayConfig,
  resolveWechatPayStored,
  setting,
  type AlipayConfig,
  type WechatPayConfig,
} from "@qingjian/core";

import { getDb } from "@/lib/db";

export const WECHAT_PAY_SETTING_KEY = "payment.wechat";
export const ALIPAY_SETTING_KEY = "payment.alipay";

export function settingsSecret(): string {
  return process.env.BETTER_AUTH_SECRET ?? "";
}

export async function readPaymentSettingRow(key: string): Promise<{
  found: boolean;
  value: unknown;
}> {
  try {
    const rows = await getDb().select({ value: setting.value }).from(setting).where(eq(setting.key, key));
    return { found: rows.length > 0, value: rows[0]?.value };
  } catch {
    return { found: false, value: null };
  }
}

/** Database settings (admin 支付设置) override environment variables when a row exists. */
export async function getWechatPayConfig(): Promise<WechatPayConfig | null> {
  const stored = await readPaymentSettingRow(WECHAT_PAY_SETTING_KEY);
  if (stored.found) return resolveWechatPayStored(stored.value, settingsSecret());
  return resolveWechatPayConfig(process.env);
}

export async function getAlipayConfig(): Promise<AlipayConfig | null> {
  const stored = await readPaymentSettingRow(ALIPAY_SETTING_KEY);
  if (stored.found) return resolveAlipayStored(stored.value, settingsSecret());
  return resolveAlipayConfig(process.env);
}
