/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  eq,
  WEBHOOK_EVENTS,
  webhookDelivery,
  webhookEndpoint,
  webhookSignatureHeader,
} from "@qingjian/core";

import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function addWebhookEndpointAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("settings.manage");
  const rawUrl = field(formData, "url").trim();
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    redirect("/admin/webhooks?error=url");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    redirect("/admin/webhooks?error=url");
  }

  const selected = formData
    .getAll("events")
    .filter((value): value is string => typeof value === "string")
    .filter((value) => (WEBHOOK_EVENTS as readonly string[]).includes(value));
  const events = [...new Set(selected)];
  if (events.length === 0) redirect("/admin/webhooks?error=events");

  const providedSecret = field(formData, "secret").trim();
  const secret = providedSecret || `whsec_${randomBytes(16).toString("hex")}`;

  const db = getDb();
  const id = randomUUID();
  try {
    await db.insert(webhookEndpoint).values({
      id,
      url: url.toString(),
      secret,
      events,
      isActive: true,
    });
  } catch {
    redirect("/admin/webhooks?error=failed");
  }

  await writeAudit({
    actorId: session.user.id,
    action: "webhook.endpoint_add",
    targetType: "webhook_endpoint",
    targetId: id,
    diff: { url: url.toString(), events },
  });

  revalidatePath("/admin/webhooks");
  redirect(`/admin/webhooks?ok=added&secret=${encodeURIComponent(secret)}`);
}

export async function toggleWebhookEndpointAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("settings.manage");
  const id = field(formData, "id").trim();
  if (!id) redirect("/admin/webhooks");
  const db = getDb();
  const rows = await db.select().from(webhookEndpoint).where(eq(webhookEndpoint.id, id));
  const existing = rows[0];
  if (existing) {
    await db
      .update(webhookEndpoint)
      .set({ isActive: !existing.isActive, updatedAt: new Date() })
      .where(eq(webhookEndpoint.id, id));
    await writeAudit({
      actorId: session.user.id,
      action: "webhook.endpoint_toggle",
      targetType: "webhook_endpoint",
      targetId: id,
      diff: { url: existing.url, isActive: !existing.isActive },
    });
  }
  revalidatePath("/admin/webhooks");
  redirect("/admin/webhooks?ok=toggled");
}

export async function deleteWebhookEndpointAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("settings.manage");
  const id = field(formData, "id").trim();
  if (!id) redirect("/admin/webhooks");
  const db = getDb();
  const rows = await db.select().from(webhookEndpoint).where(eq(webhookEndpoint.id, id));
  const existing = rows[0];
  if (existing) {
    await db.delete(webhookEndpoint).where(eq(webhookEndpoint.id, id));
    await writeAudit({
      actorId: session.user.id,
      action: "webhook.endpoint_delete",
      targetType: "webhook_endpoint",
      targetId: id,
      diff: { url: existing.url },
    });
  }
  revalidatePath("/admin/webhooks");
  redirect("/admin/webhooks?ok=deleted");
}

export async function pingWebhookEndpointAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("settings.manage");
  const id = field(formData, "id").trim();
  if (!id) redirect("/admin/webhooks");
  const db = getDb();
  const rows = await db.select().from(webhookEndpoint).where(eq(webhookEndpoint.id, id));
  const endpoint = rows[0];
  if (!endpoint) redirect("/admin/webhooks?error=failed");

  const payload = JSON.stringify({
    event: "ping",
    sentAt: new Date().toISOString(),
    data: { message: "青简 Webhook 测试事件" },
  });
  let status = "failed";
  let statusCode: number | null = null;
  let error: string | null = null;
  try {
    const response = await fetch(endpoint.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-qingjian-event": "ping",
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

  await db.insert(webhookDelivery).values({
    id: randomUUID(),
    endpointId: endpoint.id,
    event: "ping",
    status,
    statusCode,
    error,
  });
  await writeAudit({
    actorId: session.user.id,
    action: "webhook.test",
    targetType: "webhook_endpoint",
    targetId: endpoint.id,
    diff: { url: endpoint.url, status, statusCode },
  });

  revalidatePath("/admin/webhooks");
  redirect(`/admin/webhooks?ok=${status === "success" ? "ping" : "ping_failed"}`);
}
