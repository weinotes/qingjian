/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import {
  openPaymentConfig,
  resolveAlipayStored,
  resolveWechatPayStored,
  sealPaymentConfig,
} from "./settings";

const SECRET = "unit-test-secret-000000000000000000";

describe("payment settings encryption", () => {
  it("round-trips a sealed payload and rejects wrong secrets or tampering", () => {
    const sealed = sealPaymentConfig({ mchid: "mch-1", note: "测试" }, SECRET);
    expect(openPaymentConfig<{ mchid: string }>(sealed, SECRET)).toEqual({
      mchid: "mch-1",
      note: "测试",
    });
    expect(openPaymentConfig(sealed, "another-secret-111111111111111111111")).toBeNull();
    const parts = sealed.split(".");
    const flipped = [parts[0], parts[1], parts[2], `${(parts[3] ?? "").startsWith("A") ? "B" : "A"}${(parts[3] ?? "").slice(1)}`].join(".");
    expect(openPaymentConfig(flipped, SECRET)).toBeNull();
    expect(openPaymentConfig("v1.bad", SECRET)).toBeNull();
    expect(openPaymentConfig(null, SECRET)).toBeNull();
  });

  it("resolves stored WeChat Pay settings only when enabled and complete", () => {
    const payload = {
      mchid: "1900000001",
      appid: "wx-app",
      apiV3Key: "k".repeat(32),
      certSerial: "SERIAL01",
      privateKeyPem: "line1\\nline2",
      platformCertPem: "cert-line",
      notifyUrl: "https://example.org/cb",
    };
    const sealed = sealPaymentConfig(payload, SECRET);
    expect(resolveWechatPayStored({ enabled: true, sealed }, SECRET)).toEqual({
      mchid: "1900000001",
      appid: "wx-app",
      apiV3Key: "k".repeat(32),
      certSerial: "SERIAL01",
      privateKeyPem: "line1\nline2",
      platformCertPem: "cert-line",
      notifyUrl: "https://example.org/cb",
    });
    expect(resolveWechatPayStored({ enabled: false, sealed }, SECRET)).toBeNull();
    expect(resolveWechatPayStored({ enabled: true, sealed }, "wrong-secret")).toBeNull();
    const incomplete = sealPaymentConfig({ ...payload, platformCertPem: "" }, SECRET);
    expect(resolveWechatPayStored({ enabled: true, sealed: incomplete }, SECRET)).toBeNull();
  });

  it("resolves stored Alipay settings with the default gateway", () => {
    const sealed = sealPaymentConfig(
      {
        appId: "2021000000000000",
        privateKeyPem: "private-line",
        alipayPublicKeyPem: "public-line",
      },
      SECRET,
    );
    expect(resolveAlipayStored({ enabled: true, sealed }, SECRET)).toEqual({
      appId: "2021000000000000",
      privateKeyPem: "private-line",
      alipayPublicKeyPem: "public-line",
      gatewayUrl: "https://openapi.alipay.com/gateway.do",
    });
    expect(resolveAlipayStored({ enabled: false, sealed }, SECRET)).toBeNull();
    expect(resolveAlipayStored({ enabled: true, sealed: null }, SECRET)).toBeNull();
  });
});
