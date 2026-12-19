/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import { signWebhookPayload, webhookSignatureHeader } from "./webhook";

describe("webhook signing", () => {
  it("produces a stable HMAC-SHA256 hex digest", () => {
    const body = JSON.stringify({ event: "order.paid", data: { orderNo: "QJ1" } });
    const signature = signWebhookPayload("secret", body);
    expect(signature).toMatch(/^[0-9a-f]{64}$/);
    expect(signWebhookPayload("secret", body)).toBe(signature);
    expect(signWebhookPayload("other-secret", body)).not.toBe(signature);
    expect(webhookSignatureHeader("secret", body)).toBe(`sha256=${signature}`);
  });
});
