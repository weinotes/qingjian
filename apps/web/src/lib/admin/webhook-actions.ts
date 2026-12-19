/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  eq,
  resolveWebhookSecret,
  sealWebhookSecret,
  validateWebhookUrl,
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
  const checkedUrl = await validateWebhookUrl(rawUrl);
  if (!checkedUrl.ok) redirect("/admin/webhooks?error=url");
  url = checkedUrl.url;

  const selected = formData
    .getAll("events")
    .filter((value): value is string => typeof value === "string")
    .filter((value) => (WEBHOOK_EVENTS as readonly string[]).includes(value));
  const events = [...new Set(selected)];
  if (events.length === 0) redirect("/admin/webhooks?error=events");

  const providedSecret = field(formData, "secret").trim();
  if (providedSecret.length < 16 || providedSecret.length > 120) {
    redirect("/admin/webhooks?error=secret");
  }
  const encryptionKey = process.env.BETTER_AUTH_SECRET ?? "";
  if (!encryptionKey) redirect("/admin/webhooks?error=failed");
  const secret = sealWebhookSecret(providedSecret, encryptionKey);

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
  redirect("/admin/webhooks?ok=added");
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
    const checkedUrl = await validateWebhookUrl(endpoint.url);
    if (!checkedUrl.ok) throw new Error(checkedUrl.error);
    const encryptionKey = process.env.BETTER_AUTH_SECRET ?? "";
    const secret = resolveWebhookSecret(endpoint.secret, encryptionKey);
    if (!secret) throw new Error("Webhook 签名密钥不可用，请重新创建该 Webhook");
    if (!endpoint.secret.startsWith("v1.") && encryptionKey) {
      await db
        .update(webhookEndpoint)
        .set({ secret: sealWebhookSecret(secret, encryptionKey), updatedAt: new Date() })
        .where(eq(webhookEndpoint.id, endpoint.id));
    }
    const response = await fetch(checkedUrl.url.toString(), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-qingjian-event": "ping",
        "x-qingjian-signature": webhookSignatureHeader(secret, payload),
      },
      body: payload,
      redirect: "error",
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
