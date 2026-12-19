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

export interface SettleOnlinePaymentInput {
  orderNo: string;
  channel: "wechat" | "alipay";
  channelTradeNo: string;
  amountFen: number;
  rawPayload: unknown;
}

export type SettleOnlinePaymentResult =
  | { status: "paid" }
  | { status: "already_paid" }
  | { status: "not_found" }
  | { status: "amount_mismatch" }
  | { status: "not_payable" }
  | { status: "trade_conflict" }
  | { status: "failed" };

/**
 * Idempotently marks an order paid from a verified online-payment callback:
 * records the payment row, flips the order to paid and extends membership
 * validity when the order is tied to a member archive.
 */
export async function settleOnlinePayment(
  input: SettleOnlinePaymentInput,
): Promise<SettleOnlinePaymentResult> {
  const db = getDb();
  const orderRows = await db.select().from(feeOrder).where(eq(feeOrder.orderNo, input.orderNo));
  const order = orderRows[0];
  if (!order) return { status: "not_found" };
  if (order.status === "paid") return { status: "already_paid" };
  if (order.status !== "pending") return { status: "not_payable" };
  if (input.amountFen !== order.amount) return { status: "amount_mismatch" };

  const now = new Date();
  let outcome: "paid" | "already_paid" | "trade_conflict";
  try {
    outcome = await db.transaction(async (tx) => {
      const existing = await tx
        .select({ id: payment.id, orderId: payment.orderId })
        .from(payment)
        .where(
          and(
            eq(payment.channel, input.channel),
            eq(payment.channelTradeNo, input.channelTradeNo),
          ),
        );
      if (existing[0] && existing[0].orderId !== order.id) return "trade_conflict";

      // Atomic claim: only the transaction that flips pending -> paid applies side effects.
      const updated = await tx
        .update(feeOrder)
        .set({ status: "paid", paidAt: now, updatedAt: now })
        .where(and(eq(feeOrder.id, order.id), eq(feeOrder.status, "pending")))
        .returning({ id: feeOrder.id });
      if (updated.length === 0) return "already_paid";

      if (existing[0]) {
        await tx
          .update(payment)
          .set({
            status: "paid",
            amount: input.amountFen,
            rawPayload: input.rawPayload,
            paidAt: now,
            updatedAt: now,
          })
          .where(eq(payment.id, existing[0].id));
      } else {
        const placeholder = await tx
          .select({ id: payment.id })
          .from(payment)
          .where(
            and(
              eq(payment.orderId, order.id),
              eq(payment.channel, input.channel),
              eq(payment.status, "created"),
            ),
          )
          .limit(1);
        if (placeholder[0]) {
          await tx
            .update(payment)
            .set({
              channelTradeNo: input.channelTradeNo,
              status: "paid",
              amount: input.amountFen,
              rawPayload: input.rawPayload,
              paidAt: now,
              updatedAt: now,
            })
            .where(eq(payment.id, placeholder[0].id));
        } else {
          await tx.insert(payment).values({
            id: randomUUID(),
            orderId: order.id,
            channel: input.channel,
            channelTradeNo: input.channelTradeNo,
            amount: input.amountFen,
            status: "paid",
            rawPayload: input.rawPayload,
            paidAt: now,
          });
        }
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
      return "paid";
    });
  } catch (error) {
    console.error("Settle online payment failed", input.orderNo, error);
    return { status: "failed" };
  }
  if (outcome !== "paid") return { status: outcome };

  await writeAudit({
    actorId: null,
    action: "fee_order.online_paid",
    targetType: "fee_order",
    targetId: order.id,
    diff: {
      orderNo: order.orderNo,
      channel: input.channel,
      channelTradeNo: input.channelTradeNo,
      amount: input.amountFen,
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
    title: "会费订单支付成功",
    body: `订单 ${order.orderNo} 已通过在线支付完成。${
      order.periodStart && order.periodEnd
        ? `会员有效期：${order.periodStart} 至 ${order.periodEnd}。`
        : ""
    }`,
    link: "/member",
  });
  await emitWebhook("order.paid", {
    orderNo: order.orderNo,
    amount: order.amount,
    channel: input.channel,
    userId: order.userId,
  });

  return { status: "paid" };
}
