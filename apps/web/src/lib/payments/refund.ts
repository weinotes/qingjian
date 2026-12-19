/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";

import { and, eq, feeOrder, feeRefund, payment } from "@qingjian/core";

import { getDb } from "@/lib/db";

export type RefundPaymentResult =
  | { status: "refunded" }
  | { status: "already_refunded" }
  | { status: "not_found" }
  | { status: "not_paid" }
  | { status: "no_payment" }
  | { status: "amount_mismatch" }
  | { status: "failed" };

export async function refundPayment(input: {
  orderId: string;
  amountFen: number;
  reason: string;
  channelNote: string | null;
  proofMediaId: string | null;
  operatorId: string;
}): Promise<RefundPaymentResult> {
  const db = getDb();
  const orderRows = await db.select().from(feeOrder).where(eq(feeOrder.id, input.orderId));
  const order = orderRows[0];
  if (!order) return { status: "not_found" };
  if (order.status === "refunded") return { status: "already_refunded" };
  if (order.status !== "paid") return { status: "not_paid" };

  const paidRows = await db
    .select()
    .from(payment)
    .where(and(eq(payment.orderId, order.id), eq(payment.status, "paid")));
  const paid = paidRows[0];
  if (!paid) return { status: "no_payment" };
  if (input.amountFen !== paid.amount) return { status: "amount_mismatch" };

  const now = new Date();
  try {
    const outcome = await db.transaction(async (tx) => {
      const claimedOrder = await tx
        .update(feeOrder)
        .set({ status: "refunded", updatedAt: now })
        .where(and(eq(feeOrder.id, order.id), eq(feeOrder.status, "paid")))
        .returning({ id: feeOrder.id });
      if (claimedOrder.length === 0) return "already_refunded" as const;

      const claimedPayment = await tx
        .update(payment)
        .set({ status: "refunded", updatedAt: now })
        .where(and(eq(payment.id, paid.id), eq(payment.status, "paid")))
        .returning({ id: payment.id });
      if (claimedPayment.length === 0) throw new Error("Paid payment was concurrently changed");

      await tx.insert(feeRefund).values({
        id: randomUUID(),
        orderId: order.id,
        paymentId: paid.id,
        amount: input.amountFen,
        reason: input.reason,
        channelNote: input.channelNote,
        proofMediaId: input.proofMediaId,
        operatorId: input.operatorId,
        refundedAt: now,
      });
      return "refunded" as const;
    });
    return { status: outcome };
  } catch (error) {
    console.error("Refund payment failed", input.orderId, error);
    return { status: "failed" };
  }
}
