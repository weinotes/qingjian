/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";

import { auditLog } from "@qingjian/core";

import { getDb } from "./db";

async function requestIp(): Promise<string | null> {
  try {
    const list = await headers();
    const forwarded = list.get("x-forwarded-for");
    const raw = forwarded?.split(",")[0]?.trim() || list.get("x-real-ip")?.trim() || "";
    return raw ? raw.slice(0, 64) : null;
  } catch {
    return null;
  }
}

export async function writeAudit(input: {
  actorId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  diff?: unknown;
}) {
  await getDb()
    .insert(auditLog)
    .values({
      id: randomUUID(),
      actorId: input.actorId,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      diff: input.diff ?? null,
      ip: await requestIp(),
    });
}
