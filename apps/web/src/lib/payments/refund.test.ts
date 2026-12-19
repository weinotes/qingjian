/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  count,
  eq,
  feeOrder,
  feeRefund,
  member,
  memberType,
  payment,
  user,
} from "@qingjian/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const envFile = fileURLToPath(new URL("../../../../../.env", import.meta.url));
if (!process.env.DATABASE_URL && existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const { closeDb, getDb } = await import("@/lib/db");
const { refundPayment } = await import("./refund");

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("refundPayment", () => {
  const suffix = randomUUID().slice(0, 8);
  const ids = {
    operator: randomUUID(),
    user: randomUUID(),
    memberType: randomUUID(),
    member: randomUUID(),
    order: randomUUID(),
    payment: randomUUID(),
  };

  beforeAll(async () => {
    const db = getDb();
    await db.insert(user).values([
      { id: ids.operator, name: "退款财务", email: `refund-operator-${suffix}@example.test` },
      { id: ids.user, name: "退款会员", email: `refund-member-${suffix}@example.test` },
    ]);
    await db.insert(memberType).values({
      id: ids.memberType,
      name: "退款测试类型",
      code: `refund-type-${suffix}`,
      feeAmount: 10000,
      durationMonths: 12,
    });
    await db.insert(member).values({
      id: ids.member,
      userId: ids.user,
      memberNo: `QJ-R-${suffix}`,
      memberTypeId: ids.memberType,
      name: "退款会员",
      status: "active",
    });
    await db.insert(feeOrder).values({
      id: ids.order,
      orderNo: `QJREFUND-${suffix}`,
      memberId: ids.member,
      userId: ids.user,
      memberTypeId: ids.memberType,
      purpose: "renewal",
      amount: 10000,
      status: "paid",
    });
    await db.insert(payment).values({
      id: ids.payment,
      orderId: ids.order,
      channel: "manual",
      channelTradeNo: `MANUAL-${suffix}`,
      amount: 10000,
      status: "paid",
    });
  });

  afterAll(async () => {
    try {
      const db = getDb();
      await db.delete(feeRefund).where(eq(feeRefund.orderId, ids.order));
      await db.delete(payment).where(eq(payment.orderId, ids.order));
      await db.delete(feeOrder).where(eq(feeOrder.id, ids.order));
      await db.delete(member).where(eq(member.id, ids.member));
      await db.delete(memberType).where(eq(memberType.id, ids.memberType));
      await db.delete(user).where(eq(user.id, ids.operator));
      await db.delete(user).where(eq(user.id, ids.user));
    } finally {
      await closeDb();
    }
  });

  it("records one full refund when two requests race", async () => {
    const input = {
      orderId: ids.order,
      amountFen: 10000,
      reason: "测试重复退款",
      channelNote: null,
      proofMediaId: null,
      operatorId: ids.operator,
    };
    const results = await Promise.all([refundPayment(input), refundPayment(input)]);
    expect(results.map((result) => result.status).sort()).toEqual([
      "already_refunded",
      "refunded",
    ]);

    const db = getDb();
    const [refundCount] = await db
      .select({ value: count() })
      .from(feeRefund)
      .where(eq(feeRefund.orderId, ids.order));
    expect(refundCount?.value).toBe(1);
    expect((await db.select().from(feeOrder).where(eq(feeOrder.id, ids.order)))[0]?.status).toBe(
      "refunded",
    );
    expect((await db.select().from(payment).where(eq(payment.id, ids.payment)))[0]?.status).toBe(
      "refunded",
    );
  });
});
