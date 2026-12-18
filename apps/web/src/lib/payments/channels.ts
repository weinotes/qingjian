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
