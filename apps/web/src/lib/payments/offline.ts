/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";

import { and, eq, feeOrder, member, payment, user } from "@qingjian/core";

import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { notifyUser } from "@/lib/notify";
import { emitWebhook } from "@/lib/webhooks";

export type ConfirmOfflinePaymentResult =
  | { status: "paid" }
  | { status: "already_paid" }
  | { status: "not_found" }
  | { status: "not_pending" }
  | { status: "failed" };

/**
 * Confirms an offline (bank transfer / manual) payment. The order is claimed
 * with a conditional UPDATE inside the transaction, so concurrent or repeated
 * confirmations only apply the payment, audit, notification and webhook once.
 */
export async function confirmOfflinePayment(input: {
  orderId: string;
  operatorId: string;
}): Promise<ConfirmOfflinePaymentResult> {
  const db = getDb();
  const orderRows = await db.select().from(feeOrder).where(eq(feeOrder.id, input.orderId));
  const order = orderRows[0];
  if (!order) return { status: "not_found" };
  if (order.status === "paid") return { status: "already_paid" };
  if (order.status !== "pending") return { status: "not_pending" };

  const now = new Date();
  let claimed: boolean;
  try {
    claimed = await db.transaction(async (tx) => {
      const updated = await tx
        .update(feeOrder)
        .set({ status: "paid", paidAt: now, updatedAt: now })
        .where(and(eq(feeOrder.id, order.id), eq(feeOrder.status, "pending")))
        .returning({ id: feeOrder.id });
      if (updated.length === 0) return false;

      const pendingPayment = await tx
        .select({ id: payment.id })
        .from(payment)
        .where(
          and(
            eq(payment.orderId, order.id),
            eq(payment.channel, "bank_transfer"),
            eq(payment.status, "created"),
          ),
        );

      if (pendingPayment[0]) {
        await tx
          .update(payment)
          .set({ status: "paid", paidAt: now, operatorId: input.operatorId, updatedAt: now })
          .where(eq(payment.id, pendingPayment[0].id));
      } else {
        await tx.insert(payment).values({
          id: randomUUID(),
          orderId: order.id,
          channel: "manual",
          channelTradeNo: `MANUAL-${order.orderNo}`,
          amount: order.amount,
          status: "paid",
          operatorId: input.operatorId,
          paidAt: now,
        });
      }

      if (order.memberId) {
        await tx
          .update(member)
          .set({
            status: "active",
            validFrom: order.periodStart,
            validUntil: order.periodEnd,
            updatedAt: now,
          })
          .where(eq(member.id, order.memberId));
      }

      return true;
    });
  } catch (error) {
    console.error("Confirm offline payment failed", input.orderId, error);
    return { status: "failed" };
  }
  if (!claimed) return { status: "already_paid" };

  await writeAudit({
    actorId: input.operatorId,
    action: "fee_order.manual_confirm",
    targetType: "fee_order",
    targetId: order.id,
    diff: {
      orderNo: order.orderNo,
      amount: order.amount,
      memberId: order.memberId,
      periodStart: order.periodStart,
      periodEnd: order.periodEnd,
    },
  });

  const payerRows = await db
    .select({ email: user.email })
    .from(user)
    .where(eq(user.id, order.userId));
  await notifyUser({
    userId: order.userId,
    email: payerRows[0]?.email ?? null,
    type: "order.paid",
    title: "会费订单已确认收款",
    body: `订单 ${order.orderNo} 已确认收款。${order.periodStart && order.periodEnd ? `会员有效期：${order.periodStart} 至 ${order.periodEnd}。` : ""}`,
    link: "/member",
  });
  await emitWebhook("order.paid", {
    orderNo: order.orderNo,
    amount: order.amount,
    channel: "manual",
    userId: order.userId,
  });

  return { status: "paid" };
}
