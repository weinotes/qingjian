/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  and,
  auditLog,
  count,
  eq,
  feeOrder,
  inArray,
  member,
  memberType,
  notification,
  payment,
  user,
} from "@qingjian/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const envFile = fileURLToPath(new URL("../../../../../.env", import.meta.url));
if (!process.env.DATABASE_URL && existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

// Imported after the env file is loaded so getDb() sees DATABASE_URL in local runs.
const { closeDb, getDb } = await import("@/lib/db");
const { confirmOfflinePayment } = await import("./offline");

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("confirmOfflinePayment", () => {
  const suffix = randomUUID().slice(0, 8);
  const ids = {
    operator: randomUUID(),
    memberUser: randomUUID(),
    memberType: randomUUID(),
    member: randomUUID(),
    order: randomUUID(),
    orderNoPayment: randomUUID(),
  };
  const orderNo = `QJTEST-${suffix}`;
  const orderNoPayment = `QJTEST-M-${suffix}`;

  beforeAll(async () => {
    const db = getDb();
    await db.insert(user).values([
      { id: ids.operator, name: "测试财务", email: `offline-operator-${suffix}@example.test` },
      { id: ids.memberUser, name: "测试会员", email: `offline-member-${suffix}@example.test` },
    ]);
    await db.insert(memberType).values({
      id: ids.memberType,
      name: "测试会员类型",
      code: `offline-type-${suffix}`,
      feeAmount: 10000,
      durationMonths: 12,
    });
    await db.insert(member).values({
      id: ids.member,
      userId: ids.memberUser,
      memberNo: `QJ-T-${suffix}`,
      memberTypeId: ids.memberType,
      name: "测试会员",
      status: "expired",
    });
    await db.insert(feeOrder).values([
      {
        id: ids.order,
        orderNo,
        memberId: ids.member,
        userId: ids.memberUser,
        memberTypeId: ids.memberType,
        purpose: "renewal",
        periodStart: "2027-01-01",
        periodEnd: "2027-12-31",
        amount: 10000,
        status: "pending",
      },
      {
        id: ids.orderNoPayment,
        orderNo: orderNoPayment,
        userId: ids.memberUser,
        memberTypeId: ids.memberType,
        purpose: "renewal",
        amount: 10000,
        status: "pending",
      },
    ]);
    await db.insert(payment).values({
      id: randomUUID(),
      orderId: ids.order,
      channel: "bank_transfer",
      channelTradeNo: `BT-${orderNo}`,
      amount: 10000,
      status: "created",
      payerNote: "测试转账",
    });
  });

  afterAll(async () => {
    try {
      const db = getDb();
      const orderIds = [ids.order, ids.orderNoPayment];
      await db.delete(auditLog).where(inArray(auditLog.targetId, orderIds));
      await db.delete(notification).where(eq(notification.userId, ids.memberUser));
      await db.delete(payment).where(inArray(payment.orderId, orderIds));
      await db.delete(feeOrder).where(inArray(feeOrder.id, orderIds));
      await db.delete(member).where(eq(member.id, ids.member));
      await db.delete(memberType).where(eq(memberType.id, ids.memberType));
      await db.delete(user).where(inArray(user.id, [ids.operator, ids.memberUser]));
    } finally {
      await closeDb();
    }
  });

  it("applies side effects once when two confirmations race", async () => {
    const results = await Promise.all([
      confirmOfflinePayment({ orderId: ids.order, operatorId: ids.operator }),
      confirmOfflinePayment({ orderId: ids.order, operatorId: ids.operator }),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual(["already_paid", "paid"]);

    const db = getDb();
    const orderRows = await db.select().from(feeOrder).where(eq(feeOrder.id, ids.order));
    expect(orderRows[0]?.status).toBe("paid");
    expect(orderRows[0]?.paidAt).not.toBeNull();

    const paymentRows = await db.select().from(payment).where(eq(payment.orderId, ids.order));
    expect(paymentRows).toHaveLength(1);
    expect(paymentRows[0]).toMatchObject({ status: "paid", channel: "bank_transfer" });

    const memberRows = await db.select().from(member).where(eq(member.id, ids.member));
    expect(memberRows[0]).toMatchObject({
      status: "active",
      validFrom: "2027-01-01",
      validUntil: "2027-12-31",
    });

    const [notificationCount] = await db
      .select({ value: count() })
      .from(notification)
      .where(and(eq(notification.userId, ids.memberUser), eq(notification.type, "order.paid")));
    expect(notificationCount?.value).toBe(1);

    const [auditCount] = await db
      .select({ value: count() })
      .from(auditLog)
      .where(and(eq(auditLog.targetId, ids.order), eq(auditLog.action, "fee_order.manual_confirm")));
    expect(auditCount?.value).toBe(1);

    const again = await confirmOfflinePayment({ orderId: ids.order, operatorId: ids.operator });
    expect(again.status).toBe("already_paid");
  });

  it("records a manual payment for orders without a transfer voucher", async () => {
    const first = await confirmOfflinePayment({
      orderId: ids.orderNoPayment,
      operatorId: ids.operator,
    });
    expect(first.status).toBe("paid");
    const second = await confirmOfflinePayment({
      orderId: ids.orderNoPayment,
      operatorId: ids.operator,
    });
    expect(second.status).toBe("already_paid");

    const paymentRows = await getDb()
      .select()
      .from(payment)
      .where(eq(payment.orderId, ids.orderNoPayment));
    expect(paymentRows).toHaveLength(1);
    expect(paymentRows[0]).toMatchObject({
      channel: "manual",
      channelTradeNo: `MANUAL-${orderNoPayment}`,
      status: "paid",
      operatorId: ids.operator,
    });
  });
});
