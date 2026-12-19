/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { createSign, generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";

import { queryAlipayTrade, type AlipayConfig } from "./alipay";
import { queryWechatOrder, type WechatPayConfig } from "./wechat";
import { decideReconcileAction } from "./reconcile";

function keyPair() {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  return {
    publicPem: publicKey.export({ type: "spki", format: "pem" }).toString(),
    privatePem: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
  };
}

describe("payment reconciliation", () => {
  it("queries WeChat orders by out_trade_no and maps states", async () => {
    const keys = keyPair();
    const config: WechatPayConfig = {
      mchid: "1900000001",
      appid: "wx-test",
      apiV3Key: "0123456789abcdef0123456789abcdef",
      certSerial: "SERIAL123",
      privateKeyPem: keys.privatePem,
      platformCertPem: keys.publicPem,
    };
    const captured: { url?: string; method?: string } = {};
    const fetchOk = (async (url: string, init?: RequestInit) => {
      captured.url = url;
      captured.method = init?.method;
      return new Response(
        JSON.stringify({ trade_state: "SUCCESS", transaction_id: "WX-TX-1", amount: { total: 5000 } }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;
    const result = await queryWechatOrder(config, "QJ20261219-ABC123", fetchOk);
    expect(result).toEqual({ ok: true, state: "SUCCESS", transactionId: "WX-TX-1", amountFen: 5000 });
    expect(captured.method).toBe("GET");
    expect(captured.url).toContain("/v3/pay/transactions/out-trade-no/QJ20261219-ABC123?mchid=1900000001");

    const fetch404 = (async () => new Response("not found", { status: 404 })) as unknown as typeof fetch;
    expect(await queryWechatOrder(config, "QJ1", fetch404)).toEqual({ ok: true, state: "NOT_FOUND" });
  });

  it("queries Alipay orders and verifies the response signature", async () => {
    const alipayKeys = keyPair();
    const config: AlipayConfig = {
      appId: "2021000000",
      privateKeyPem: keyPair().privatePem,
      alipayPublicKeyPem: alipayKeys.publicPem,
      gatewayUrl: "https://openapi.alipay.com/gateway.do",
    };
    const nodeRaw =
      '{"code":"10000","msg":"Success","trade_status":"TRADE_SUCCESS","trade_no":"ALI1","total_amount":"50.00"}';
    const signer = createSign("RSA-SHA256");
    signer.update(nodeRaw, "utf8");
    signer.end();
    const sign = signer.sign(alipayKeys.privatePem, "base64");
    const fetchOk = (async () =>
      new Response(`{"alipay_trade_query_response":${nodeRaw},"sign":"${sign}"}`, {
        status: 200,
      })) as unknown as typeof fetch;
    const result = await queryAlipayTrade(config, "QJ20261219-ABC123", fetchOk);
    expect(result).toEqual({ ok: true, state: "SUCCESS", tradeNo: "ALI1", amountFen: 5000 });

    const tampered = nodeRaw.replace('"50.00"', '"1.00"');
    const fetchTampered = (async () =>
      new Response(`{"alipay_trade_query_response":${tampered},"sign":"${sign}"}`, {
        status: 200,
      })) as unknown as typeof fetch;
    const failed = await queryAlipayTrade(config, "QJ20261219-ABC123", fetchTampered);
    expect(failed.ok).toBe(false);
    expect(failed.error).toContain("验签失败");
  });

  it("decides reconcile actions from local and channel state", () => {
    const base = { localStatus: "pending" as const, orderAmountFen: 5000 };
    expect(decideReconcileAction({ ...base, channelState: "SUCCESS", channelAmountFen: 5000 })).toBe("recover");
    expect(decideReconcileAction({ ...base, channelState: "SUCCESS", channelAmountFen: 4999 })).toBe("mismatch");
    expect(decideReconcileAction({ ...base, channelState: "CLOSED" })).toBe("close");
    expect(decideReconcileAction({ ...base, channelState: "NOT_FOUND" })).toBe("close");
    expect(decideReconcileAction({ ...base, channelState: "NOTPAY" })).toBe("pending");
    expect(decideReconcileAction({ localStatus: "paid", channelState: "SUCCESS", orderAmountFen: 5000 })).toBe("skip");
  });
});
