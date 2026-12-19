/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";

import {
  eq,
  webhookDelivery,
  webhookEndpoint,
  webhookSignatureHeader,
  type WebhookEvent,
} from "@qingjian/core";

import { getDb } from "@/lib/db";

/**
 * Delivers an event to every active endpoint subscribed to it. Each delivery
 * is logged; failures never throw so business actions stay unaffected.
 */
export async function emitWebhook(event: WebhookEvent, data: unknown): Promise<void> {
  try {
    const db = getDb();
    const endpoints = await db
      .select()
      .from(webhookEndpoint)
      .where(eq(webhookEndpoint.isActive, true));
    const targets = endpoints.filter((endpoint) => endpoint.events.includes(event));
    if (targets.length === 0) return;

    const payload = JSON.stringify({ event, sentAt: new Date().toISOString(), data });
    for (const endpoint of targets) {
      let status = "failed";
      let statusCode: number | null = null;
      let error: string | null = null;
      try {
        const response = await fetch(endpoint.url, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-qingjian-event": event,
            "x-qingjian-signature": webhookSignatureHeader(endpoint.secret, payload),
          },
          body: payload,
          signal: AbortSignal.timeout(8000),
        });
        statusCode = response.status;
        status = response.ok ? "success" : "failed";
        if (!response.ok) error = `HTTP ${response.status}`;
      } catch (cause) {
        error = cause instanceof Error ? cause.message : "request failed";
      }
      try {
        await db.insert(webhookDelivery).values({
          id: randomUUID(),
          endpointId: endpoint.id,
          event,
          status,
          statusCode,
          error,
        });
      } catch (logError) {
        console.error("Log webhook delivery failed", logError);
      }
    }
  } catch (error) {
    console.error("Webhook dispatch failed", error);
  }
}
