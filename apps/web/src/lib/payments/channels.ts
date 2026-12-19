/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { resolveAlipayConfig, resolveWechatPayConfig } from "@qingjian/core";

export function getOnlinePaymentAvailability(): { wechat: boolean; alipay: boolean } {
  return {
    wechat: Boolean(resolveWechatPayConfig(process.env)),
    alipay: Boolean(resolveAlipayConfig(process.env)),
  };
}

export function publicBaseUrl(): string {
  return (process.env.PUBLIC_BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}
