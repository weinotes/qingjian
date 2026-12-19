/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";

import { auditLog } from "@qingjian/core";

import { getDb } from "./db";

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
    });
}
