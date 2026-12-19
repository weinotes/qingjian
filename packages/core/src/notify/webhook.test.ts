/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import {
  isBlockedNetworkAddress,
  resolveWebhookSecret,
  sealWebhookSecret,
  signWebhookPayload,
  validateWebhookUrl,
  webhookSignatureHeader,
} from "./webhook";

describe("webhook signing", () => {
  it("produces a stable HMAC-SHA256 hex digest", () => {
    const body = JSON.stringify({ event: "order.paid", data: { orderNo: "QJ1" } });
    const signature = signWebhookPayload("secret", body);
    expect(signature).toMatch(/^[0-9a-f]{64}$/);
    expect(signWebhookPayload("secret", body)).toBe(signature);
    expect(signWebhookPayload("other-secret", body)).not.toBe(signature);
    expect(webhookSignatureHeader("secret", body)).toBe(`sha256=${signature}`);
  });

  it("seals secrets and reads legacy plaintext values", () => {
    const key = "unit-test-secret-000000000000000000";
    const sealed = sealWebhookSecret("whsec_demo", key);
    expect(sealed.startsWith("v1.")).toBe(true);
    expect(resolveWebhookSecret(sealed, key)).toBe("whsec_demo");
    expect(resolveWebhookSecret(sealed, "wrong-secret-11111111111111111111")).toBeNull();
    expect(resolveWebhookSecret("legacy-plain-secret", key)).toBe("legacy-plain-secret");
  });
});

describe("webhook URL safety", () => {
  it("blocks loopback, private, link-local and mapped addresses", () => {
    expect(isBlockedNetworkAddress("127.0.0.1")).toBe(true);
    expect(isBlockedNetworkAddress("10.0.0.8")).toBe(true);
    expect(isBlockedNetworkAddress("169.254.169.254")).toBe(true);
    expect(isBlockedNetworkAddress("::1")).toBe(true);
    expect(isBlockedNetworkAddress("fc00::1")).toBe(true);
    expect(isBlockedNetworkAddress("::ffff:127.0.0.1")).toBe(true);
    expect(isBlockedNetworkAddress("8.8.8.8")).toBe(false);
  });

  it("checks DNS answers before allowing a webhook hostname", async () => {
    const publicResolver = async () => [{ address: "93.184.216.34", family: 4 }];
    const privateResolver = async () => [{ address: "192.168.1.20", family: 4 }];
    expect(await validateWebhookUrl("https://hooks.example.org/qingjian", publicResolver)).toMatchObject({
      ok: true,
    });
    expect(await validateWebhookUrl("https://hooks.example.org/qingjian", privateResolver)).toMatchObject({
      ok: false,
    });
    expect(await validateWebhookUrl("http://127.0.0.1/hook", publicResolver)).toMatchObject({
      ok: false,
    });
    expect(await validateWebhookUrl("https://user:pass@hooks.example.org", publicResolver)).toMatchObject({
      ok: false,
    });
  });
});
