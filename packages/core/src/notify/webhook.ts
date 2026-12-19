/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { createHmac } from "node:crypto";

export const WEBHOOK_EVENTS = [
  "member.approved",
  "member.rejected",
  "order.paid",
  "activity.registration",
  "paper.reviewed",
  "ping",
] as const;

export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

export function signWebhookPayload(secret: string, body: string): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

export function webhookSignatureHeader(secret: string, body: string): string {
  return `sha256=${signWebhookPayload(secret, body)}`;
}
