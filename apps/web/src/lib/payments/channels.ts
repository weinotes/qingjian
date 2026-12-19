/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { getAlipayConfig, getWechatPayConfig } from "@/lib/payments/config";

export async function getOnlinePaymentAvailability(): Promise<{ wechat: boolean; alipay: boolean }> {
  const [wechat, alipay] = await Promise.all([getWechatPayConfig(), getAlipayConfig()]);
  return { wechat: Boolean(wechat), alipay: Boolean(alipay) };
}

export function publicBaseUrl(): string {
  return (process.env.PUBLIC_BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}
