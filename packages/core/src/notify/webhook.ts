/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { createHmac, randomUUID } from "node:crypto";
import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

import { eq } from "drizzle-orm";

import type { Database } from "../db/client";
import { webhookDelivery, webhookEndpoint } from "../db/schema";
import { openPaymentConfig, sealPaymentConfig } from "../payments/settings";

export const WEBHOOK_EVENTS = [
  "member.approved",
  "member.rejected",
  "order.paid",
  "activity.registration",
  "paper.reviewed",
  "ping",
] as const;

export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

const blockedNetworks = new BlockList();
blockedNetworks.addSubnet("0.0.0.0", 8, "ipv4");
blockedNetworks.addSubnet("10.0.0.0", 8, "ipv4");
blockedNetworks.addSubnet("100.64.0.0", 10, "ipv4");
blockedNetworks.addSubnet("127.0.0.0", 8, "ipv4");
blockedNetworks.addSubnet("169.254.0.0", 16, "ipv4");
blockedNetworks.addSubnet("172.16.0.0", 12, "ipv4");
blockedNetworks.addSubnet("192.0.0.0", 24, "ipv4");
blockedNetworks.addSubnet("192.0.2.0", 24, "ipv4");
blockedNetworks.addSubnet("192.168.0.0", 16, "ipv4");
blockedNetworks.addSubnet("198.18.0.0", 15, "ipv4");
blockedNetworks.addSubnet("198.51.100.0", 24, "ipv4");
blockedNetworks.addSubnet("203.0.113.0", 24, "ipv4");
blockedNetworks.addSubnet("224.0.0.0", 4, "ipv4");
blockedNetworks.addSubnet("240.0.0.0", 4, "ipv4");
blockedNetworks.addSubnet("::", 128, "ipv6");
blockedNetworks.addSubnet("::1", 128, "ipv6");
blockedNetworks.addSubnet("fc00::", 7, "ipv6");
blockedNetworks.addSubnet("fe80::", 10, "ipv6");
blockedNetworks.addSubnet("ff00::", 8, "ipv6");

export interface WebhookAddress {
  address: string;
  family?: number;
}

export type WebhookUrlResolver = (hostname: string) => Promise<WebhookAddress[]>;

async function defaultResolver(hostname: string): Promise<WebhookAddress[]> {
  return lookup(hostname, { all: true, verbatim: true });
}

export function isBlockedNetworkAddress(address: string): boolean {
  const normalized = address.replace(/^\[|\]$/g, "").trim().toLowerCase();
  if (normalized.startsWith("::ffff:")) {
    const tail = normalized.slice("::ffff:".length);
    if (isIP(tail) === 4) return isBlockedNetworkAddress(tail);
    const hex = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(tail);
    if (hex) {
      const high = Number.parseInt(hex[1] ?? "0", 16);
      const low = Number.parseInt(hex[2] ?? "0", 16);
      const ipv4 = `${high >> 8}.${high & 0xff}.${low >> 8}.${low & 0xff}`;
      return isBlockedNetworkAddress(ipv4);
    }
    return true;
  }
  const family = isIP(normalized);
  if (family === 0) return true;
  return blockedNetworks.check(normalized, family === 4 ? "ipv4" : "ipv6");
}

export async function validateWebhookUrl(
  raw: string,
  resolver: WebhookUrlResolver = defaultResolver,
): Promise<{ ok: true; url: URL } | { ok: false; error: string }> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, error: "Webhook URL 格式无效" };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { ok: false, error: "Webhook URL 仅支持 http 或 https" };
  }
  if (url.username || url.password) {
    return { ok: false, error: "Webhook URL 不允许包含用户名或密码" };
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();
  if (!hostname || hostname === "localhost" || hostname.endsWith(".localhost")) {
    return { ok: false, error: "Webhook URL 不能指向本机地址" };
  }
  if (isIP(hostname)) {
    return isBlockedNetworkAddress(hostname)
      ? { ok: false, error: "Webhook URL 不能指向私有或保留网络地址" }
      : { ok: true, url };
  }

  let addresses: WebhookAddress[];
  try {
    addresses = await resolver(hostname);
  } catch {
    return { ok: false, error: "Webhook 域名解析失败" };
  }
  if (addresses.length === 0) return { ok: false, error: "Webhook 域名没有可用地址" };
  if (addresses.some((item) => isBlockedNetworkAddress(item.address))) {
    return { ok: false, error: "Webhook 域名解析到私有或保留网络地址" };
  }
  return { ok: true, url };
}

export function signWebhookPayload(secret: string, body: string): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

export function webhookSignatureHeader(secret: string, body: string): string {
  return `sha256=${signWebhookPayload(secret, body)}`;
}

export function sealWebhookSecret(secret: string, key: string): string {
  return sealPaymentConfig(secret, key);
}

/** Opens a sealed webhook secret and temporarily accepts legacy plaintext rows. */
export function resolveWebhookSecret(stored: string, key: string): string | null {
  const opened = openPaymentConfig<string>(stored, key);
  if (typeof opened === "string") return opened;
  return stored.startsWith("v1.") ? null : stored;
}

export interface DeliverWebhookOptions {
  secretKey: string;
  fetchImpl?: typeof fetch;
  resolver?: WebhookUrlResolver;
  timeoutMs?: number;
}

/**
 * Delivers an event to every subscribed active endpoint. URL validation happens
 * again immediately before each request to reduce DNS-rebinding exposure.
 */
export async function deliverWebhookEvent(
  db: Database,
  event: WebhookEvent,
  data: unknown,
  options: DeliverWebhookOptions,
): Promise<void> {
  try {
    const endpoints = await db
      .select()
      .from(webhookEndpoint)
      .where(eq(webhookEndpoint.isActive, true));
    const targets = endpoints.filter((endpoint) => endpoint.events.includes(event));
    if (targets.length === 0) return;

    const payload = JSON.stringify({ event, sentAt: new Date().toISOString(), data });
    const fetchImpl = options.fetchImpl ?? fetch;
    const timeoutMs = options.timeoutMs ?? 8000;

    await Promise.all(
      targets.map(async (endpoint) => {
        let status = "failed";
        let statusCode: number | null = null;
        let error: string | null = null;
        try {
          const validated = await validateWebhookUrl(endpoint.url, options.resolver);
          if (!validated.ok) throw new Error(validated.error);
          const secret = resolveWebhookSecret(endpoint.secret, options.secretKey);
          if (!secret) throw new Error("Webhook signing secret is unavailable");

          if (!endpoint.secret.startsWith("v1.") && options.secretKey) {
            try {
              await db
                .update(webhookEndpoint)
                .set({
                  secret: sealWebhookSecret(secret, options.secretKey),
                  updatedAt: new Date(),
                })
                .where(eq(webhookEndpoint.id, endpoint.id));
            } catch (migrationError) {
              console.error("Migrate legacy webhook secret failed", migrationError);
            }
          }

          const response = await fetchImpl(validated.url.toString(), {
            method: "POST",
            headers: {
              "content-type": "application/json",
              "x-qingjian-event": event,
              "x-qingjian-signature": webhookSignatureHeader(secret, payload),
            },
            body: payload,
            redirect: "error",
            signal: AbortSignal.timeout(timeoutMs),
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
      }),
    );
  } catch (error) {
    console.error("Webhook dispatch failed", error);
  }
}
