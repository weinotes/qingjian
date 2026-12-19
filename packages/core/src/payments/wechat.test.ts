/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { createVerify, generateKeyPairSync, createSign } from "node:crypto";
import { describe, expect, it } from "vitest";

import {
  buildWechatAuthorization,
  createWechatNativeOrder,
  decryptWechatResource,
  encryptWechatResource,
  resolveWechatPayConfig,
  verifyWechatCallbackSignature,
} from "./wechat";

function keyPair() {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  return {
    publicPem: publicKey.export({ type: "spki", format: "pem" }).toString(),
    privatePem: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
  };
}

const API_V3_KEY = "0123456789abcdef0123456789abcdef";

function configFor(keys: ReturnType<typeof keyPair>) {
  return {
    mchid: "1900000001",
    appid: "wx-test",
    apiV3Key: API_V3_KEY,
    certSerial: "SERIAL123",
    privateKeyPem: keys.privatePem,
    platformCertPem: keys.publicPem,
  };
}

describe("WeChat Pay V3 helpers", () => {
  it("requires full merchant configuration", () => {
    expect(resolveWechatPayConfig({})).toBeNull();
    const config = resolveWechatPayConfig({
      WECHAT_PAY_MCHID: "1900000001",
      WECHAT_PAY_APPID: "wx-test",
      WECHAT_PAY_API_V3_KEY: API_V3_KEY,
      WECHAT_PAY_CERT_SERIAL: "SERIAL123",
      WECHAT_PAY_PRIVATE_KEY: "PRIVATE",
      WECHAT_PAY_PLATFORM_CERT: "CERT",
    });
    expect(config?.mchid).toBe("1900000001");
  });

  it("signs requests with WECHATPAY2-SHA256-RSA2048", () => {
    const keys = keyPair();
    const header = buildWechatAuthorization({
      method: "POST",
      urlPath: "/v3/pay/transactions/native",
      body: '{"a":1}',
      mchid: "1900000001",
      certSerial: "SERIAL123",
      privateKeyPem: keys.privatePem,
      timestamp: "1700000000",
      nonce: "nonce-1",
    });
    expect(header.startsWith("WECHATPAY2-SHA256-RSA2048 ")).toBe(true);
    const signature = /signature="([^"]+)"/.exec(header)?.[1] ?? "";
    const verifier = createVerify("RSA-SHA256");
    verifier.update('POST\n/v3/pay/transactions/native\n1700000000\nnonce-1\n{"a":1}\n');
    verifier.end();
    expect(verifier.verify(keys.publicPem, signature, "base64")).toBe(true);
  });

  it("creates a native order and surfaces API errors", async () => {
    const keys = keyPair();
    const config = configFor(keys);
    let captured: { url?: string; body?: string; authorization?: string } = {};
    const okFetch = (async (url: string, init?: RequestInit) => {
      captured = {
        url,
        body: String(init?.body),
        authorization: (init?.headers as Record<string, string> | undefined)?.authorization,
      };
      return new Response(JSON.stringify({ code_url: "weixin://wxpay/bizpayurl?pr=abc" }), {
        status: 200,
      });
    }) as unknown as typeof fetch;
    const result = await createWechatNativeOrder(
      config,
      { orderNo: "QJ20261219-ABC123", description: "会费续费", amountFen: 20000, notifyUrl: "https://example.org/cb" },
      okFetch,
    );
    expect(result).toEqual({ ok: true, codeUrl: "weixin://wxpay/bizpayurl?pr=abc" });
    expect(captured.url).toBe("https://api.mch.weixin.qq.com/v3/pay/transactions/native");
    expect(captured.authorization?.startsWith("WECHATPAY2-SHA256-RSA2048 ")).toBe(true);
    const body = JSON.parse(captured.body ?? "{}");
    expect(body).toMatchObject({
      appid: "wx-test",
      mchid: "1900000001",
      out_trade_no: "QJ20261219-ABC123",
      notify_url: "https://example.org/cb",
      amount: { total: 20000, currency: "CNY" },
    });

    const failFetch = (async () => new Response("bad sign", { status: 401 })) as unknown as typeof fetch;
    const failed = await createWechatNativeOrder(
      config,
      { orderNo: "X", description: "d", amountFen: 1, notifyUrl: "https://example.org/cb" },
      failFetch,
    );
    expect(failed.ok).toBe(false);
    expect(failed.error).toContain("HTTP 401");
  });

  it("verifies callback signatures", () => {
    const keys = keyPair();
    const body = '{"id":"evt-1"}';
    const message = `1700000000\nnonce-1\n${body}\n`;
    const signer = createSign("RSA-SHA256");
    signer.update(message);
    signer.end();
    const signature = signer.sign(keys.privatePem, "base64");
    expect(
      verifyWechatCallbackSignature({
        timestamp: "1700000000",
        nonce: "nonce-1",
        body,
        signature,
        platformCertPem: keys.publicPem,
      }),
    ).toBe(true);
    expect(
      verifyWechatCallbackSignature({
        timestamp: "1700000000",
        nonce: "nonce-1",
        body: '{"id":"evt-2"}',
        signature,
        platformCertPem: keys.publicPem,
      }),
    ).toBe(false);
  });

  it("round-trips AES-256-GCM callback resources", () => {
    const payload = JSON.stringify({ out_trade_no: "QJ1", trade_state: "SUCCESS" });
    const ciphertext = encryptWechatResource(payload, {
      apiV3Key: API_V3_KEY,
      nonce: "nonce-123456",
      associatedData: "transaction",
    });
    expect(
      decryptWechatResource(
        { ciphertext, nonce: "nonce-123456", associatedData: "transaction" },
        API_V3_KEY,
      ),
    ).toBe(payload);
    expect(() =>
      decryptWechatResource({ ciphertext, nonce: "nonce-123456" }, API_V3_KEY),
    ).toThrow();
  });
});
