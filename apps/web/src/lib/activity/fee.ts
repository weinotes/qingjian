/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";

import { and, buildOrderNo, eq, feeOrder } from "@qingjian/core";

import { getDb } from "@/lib/db";
import { getOrderExpirySettings } from "@/lib/site";

function todayShanghai(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
}

export interface ActivityFeeOrder {
  id: string;
  orderNo: string;
  amount: number;
}

/**
 * Creates (or reuses) the pending payment order for a paid activity registration.
 * Event orders carry no memberId / memberTypeId, so confirming them never
 * touches membership validity.
 */
export async function ensureActivityFeeOrder(input: {
  activityId: string;
  title: string;
  feeAmount: number;
  userId: string;
}): Promise<ActivityFeeOrder | null> {
  if (input.feeAmount <= 0) return null;
  const db = getDb();
  const existing = await db
    .select({ id: feeOrder.id, orderNo: feeOrder.orderNo, amount: feeOrder.amount })
    .from(feeOrder)
    .where(
      and(
        eq(feeOrder.userId, input.userId),
        eq(feeOrder.activityId, input.activityId),
        eq(feeOrder.purpose, "event"),
        eq(feeOrder.status, "pending"),
      ),
    );
  if (existing[0]) return existing[0];

  const id = randomUUID();
  const orderNo = buildOrderNo(todayShanghai(), randomUUID().replace(/-/g, ""));
  const expirySettings = await getOrderExpirySettings();
  const expiresAt = new Date(Date.now() + expirySettings.eventDays * 24 * 60 * 60 * 1000);
  await db.insert(feeOrder).values({
    id,
    orderNo,
    userId: input.userId,
    memberId: null,
    activityId: input.activityId,
    memberTypeId: null,
    purpose: "event",
    amount: input.feeAmount,
    currency: "CNY",
    status: "pending",
    expiresAt,
    remark: `活动报名：${input.title}`,
  });
  return { id, orderNo, amount: input.feeAmount };
}
