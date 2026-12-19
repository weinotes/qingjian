/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { deliverWebhookEvent, type WebhookEvent } from "@qingjian/core";

import { getDb } from "@/lib/db";

/**
 * Delivers an event to every active endpoint subscribed to it. Each delivery
 * is logged; failures never throw so business actions stay unaffected.
 */
export async function emitWebhook(event: WebhookEvent, data: unknown): Promise<void> {
  await deliverWebhookEvent(getDb(), event, data, {
    secretKey: process.env.BETTER_AUTH_SECRET ?? "",
  });
}
