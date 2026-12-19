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

const { closeDb, getDb } = await import("@/lib/db");
const { settleOnlinePayment } = await import("./settle");

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("settleOnlinePayment", () => {
  const suffix = randomUUID().slice(0, 8);
  const ids = {
    memberUser: randomUUID(),
    memberType: randomUUID(),
    member: randomUUID(),
    order: randomUUID(),
    placeholderPayment: randomUUID(),
  };
  const orderNo = `QJTEST-ONLINE-${suffix}`;

  beforeAll(async () => {
    const db = getDb();
    await db.insert(user).values({
      id: ids.memberUser,
      name: "在线支付测试会员",
      email: `settle-member-${suffix}@example.test`,
    });
    await db.insert(memberType).values({
      id: ids.memberType,
      name: "在线支付测试类型",
      code: `settle-type-${suffix}`,
      feeAmount: 20000,
      durationMonths: 12,
    });
    await db.insert(member).values({
      id: ids.member,
      userId: ids.memberUser,
      memberNo: `QJ-S-${suffix}`,
      memberTypeId: ids.memberType,
      name: "在线支付测试会员",
      status: "expired",
    });
    await db.insert(feeOrder).values({
      id: ids.order,
      orderNo,
      memberId: ids.member,
      userId: ids.memberUser,
      memberTypeId: ids.memberType,
      purpose: "renewal",
      periodStart: "2027-01-01",
      periodEnd: "2027-12-31",
      amount: 20000,
      status: "pending",
    });
    await db.insert(payment).values({
      id: ids.placeholderPayment,
      orderId: ids.order,
      channel: "wechat",
      channelTradeNo: `WX-${orderNo}`,
      amount: 20000,
      status: "created",
      rawPayload: { orderNo, codeUrl: "weixin://wxpay/test" },
    });
  });

  afterAll(async () => {
    try {
      const db = getDb();
      await db.delete(auditLog).where(eq(auditLog.targetId, ids.order));
      await db.delete(notification).where(eq(notification.userId, ids.memberUser));
      await db.delete(payment).where(eq(payment.orderId, ids.order));
      await db.delete(feeOrder).where(eq(feeOrder.id, ids.order));
      await db.delete(member).where(eq(member.id, ids.member));
      await db.delete(memberType).where(eq(memberType.id, ids.memberType));
      await db.delete(user).where(inArray(user.id, [ids.memberUser]));
    } finally {
      await closeDb();
    }
  });

  it("settles once when two channel callbacks race and stays idempotent", async () => {
    const callback = {
      orderNo,
      channel: "wechat" as const,
      channelTradeNo: `WX-TEST-${suffix}`,
      amountFen: 20000,
      rawPayload: { source: "test" },
    };
    const results = await Promise.all([settleOnlinePayment(callback), settleOnlinePayment(callback)]);
    expect(results.map((result) => result.status).sort()).toEqual(["already_paid", "paid"]);

    const db = getDb();
    const orderRows = await db.select().from(feeOrder).where(eq(feeOrder.id, ids.order));
    expect(orderRows[0]?.status).toBe("paid");

    const paymentRows = await db.select().from(payment).where(eq(payment.orderId, ids.order));
    expect(paymentRows).toHaveLength(1);
    expect(paymentRows[0]).toMatchObject({
      id: ids.placeholderPayment,
      status: "paid",
      channel: "wechat",
      channelTradeNo: callback.channelTradeNo,
    });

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
      .where(and(eq(auditLog.targetId, ids.order), eq(auditLog.action, "fee_order.online_paid")));
    expect(auditCount?.value).toBe(1);

    const again = await settleOnlinePayment(callback);
    expect(again.status).toBe("already_paid");
  });
});
