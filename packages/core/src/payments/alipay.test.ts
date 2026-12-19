/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { createSign, createVerify, generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";

import {
  buildAlipayNotifySignContent,
  buildAlipayPagePayUrl,
  buildAlipaySignContent,
  resolveAlipayConfig,
  verifyAlipayNotify,
} from "./alipay";

function keyPair() {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  return {
    publicPem: publicKey.export({ type: "spki", format: "pem" }).toString(),
    privatePem: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
  };
}

describe("Alipay helpers", () => {
  it("requires app id and both keys", () => {
    expect(resolveAlipayConfig({})).toBeNull();
    const config = resolveAlipayConfig({
      ALIPAY_APP_ID: "2021000000",
      ALIPAY_PRIVATE_KEY: "PRIV",
      ALIPAY_PUBLIC_KEY: "PUB",
    });
    expect(config?.appId).toBe("2021000000");
    expect(config?.gatewayUrl).toBe("https://openapi.alipay.com/gateway.do");
  });

  it("builds a signed page-pay url", () => {
    const appKeys = keyPair();
    const config = {
      appId: "2021000000",
      privateKeyPem: appKeys.privatePem,
      alipayPublicKeyPem: "unused",
      gatewayUrl: "https://openapi.alipay.com/gateway.do",
    };
    const url = new URL(
      buildAlipayPagePayUrl(config, {
        orderNo: "QJ20261219-ABC123",
        subject: "会费续费",
        totalFen: 20000,
        notifyUrl: "https://example.org/api/payments/callback/alipay",
        returnUrl: "https://example.org/member/orders/1",
        timestamp: new Date("2026-12-19T10:00:00+08:00"),
      }),
    );
    const params: Record<string, string> = {};
    url.searchParams.forEach((value, key) => {
      params[key] = value;
    });
    expect(params.method).toBe("alipay.trade.page.pay");
    expect(params.sign_type).toBe("RSA2");
    expect(params.timestamp).toBe("2026-12-19 10:00:00");
    expect(JSON.parse(params.biz_content ?? "{}")).toMatchObject({
      out_trade_no: "QJ20261219-ABC123",
      total_amount: "200.00",
      product_code: "FAST_INSTANT_TRADE_PAY",
    });
    const verifier = createVerify("RSA-SHA256");
    verifier.update(buildAlipaySignContent(params), "utf8");
    verifier.end();
    expect(verifier.verify(appKeys.publicPem, params.sign ?? "", "base64")).toBe(true);
  });

  it("verifies async notifications with the Alipay public key", () => {
    const alipayKeys = keyPair();
    const params: Record<string, string> = {
      app_id: "2021000000",
      out_trade_no: "QJ20261219-ABC123",
      trade_status: "TRADE_SUCCESS",
      total_amount: "200.00",
      trade_no: "2026121922001400000000000001",
      sign_type: "RSA2",
    };
    const signer = createSign("RSA-SHA256");
    signer.update(buildAlipayNotifySignContent(params), "utf8");
    signer.end();
    const signed = { ...params, sign: signer.sign(alipayKeys.privatePem, "base64") };
    expect(verifyAlipayNotify(signed, alipayKeys.publicPem)).toBe(true);
    expect(verifyAlipayNotify({ ...signed, total_amount: "1.00" }, alipayKeys.publicPem)).toBe(false);
    expect(verifyAlipayNotify({ ...params, sign: "" }, alipayKeys.publicPem)).toBe(false);
  });
});
