/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  and,
  eq,
  feeOrder,
  feeRefund,
  invoiceRecord,
  parseYuanToFen,
  payment,
} from "@qingjian/core";

import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { storeImageUpload } from "@/lib/media-store";
import { requireAdmin } from "@/lib/session";

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function nullable(value: string): string | null {
  return value.length > 0 ? value : null;
}

const INVOICE_STATUSES = new Set(["not_required", "pending", "issued"]);

export async function registerRefundAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("payments.refund");
  const orderId = field(formData, "orderId").trim();
  if (!orderId) redirect("/admin/orders");

  const reason = field(formData, "reason").trim();
  if (reason.length < 2 || reason.length > 300) {
    redirect("/admin/orders?error=refund_reason");
  }
  const channelNote = field(formData, "channelNote").trim().slice(0, 120);
  const amountFen = parseYuanToFen(field(formData, "amount"));
  if (amountFen === null || amountFen <= 0) {
    redirect("/admin/orders?error=refund_amount");
  }

  const db = getDb();
  const orderRows = await db.select().from(feeOrder).where(eq(feeOrder.id, orderId));
  const order = orderRows[0];
  if (!order) redirect("/admin/orders");
  if (order.status !== "paid") redirect("/admin/orders?error=not_paid");

  const paidRows = await db
    .select()
    .from(payment)
    .where(and(eq(payment.orderId, order.id), eq(payment.status, "paid")));
  const paid = paidRows[0];
  if (!paid) redirect("/admin/orders?error=refund_no_payment");
  if (amountFen > paid.amount) redirect("/admin/orders?error=refund_amount");

  const proof = formData.get("proof");
  let proofMediaId: string | null = null;
  if (proof instanceof File && proof.size > 0) {
    const stored = await storeImageUpload(proof, session.user.id);
    if (!stored.ok) redirect("/admin/orders?error=proof");
    proofMediaId = stored.media.id;
  }

  const now = new Date();
  try {
    await db.transaction(async (tx) => {
      await tx.insert(feeRefund).values({
        id: randomUUID(),
        orderId: order.id,
        paymentId: paid.id,
        amount: amountFen,
        reason,
        channelNote: nullable(channelNote),
        proofMediaId,
        operatorId: session.user.id,
        refundedAt: now,
      });
      await tx
        .update(payment)
        .set({ status: "refunded", updatedAt: now })
        .where(eq(payment.id, paid.id));
      await tx
        .update(feeOrder)
        .set({ status: "refunded", updatedAt: now })
        .where(eq(feeOrder.id, order.id));
    });
  } catch (error) {
    console.error("Register refund failed", error);
    redirect("/admin/orders?error=failed");
  }

  await writeAudit({
    actorId: session.user.id,
    action: "fee_order.refund",
    targetType: "fee_order",
    targetId: order.id,
    diff: { orderNo: order.orderNo, amount: amountFen, reason, hasProof: Boolean(proofMediaId) },
  });

  revalidatePath("/admin/orders");
  revalidatePath("/member/orders");
  redirect("/admin/orders?ok=refunded");
}

export async function recordInvoiceAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("invoices.manage");
  const orderId = field(formData, "orderId").trim();
  if (!orderId) redirect("/admin/orders");

  const title = field(formData, "title").trim();
  const taxNo = field(formData, "taxNo").trim();
  const status = field(formData, "status").trim();
  const invoiceNo = field(formData, "invoiceNo").trim();
  const remark = field(formData, "remark").trim();

  if (title.length < 1 || title.length > 200) redirect("/admin/orders?error=invoice_title");
  if (!INVOICE_STATUSES.has(status)) redirect("/admin/orders?error=invoice_state");
  if (status === "issued" && !invoiceNo) redirect("/admin/orders?error=invoice_no");
  if (taxNo.length > 60 || invoiceNo.length > 80 || remark.length > 300) {
    redirect("/admin/orders?error=invoice_state");
  }

  const db = getDb();
  const orderRows = await db.select().from(feeOrder).where(eq(feeOrder.id, orderId));
  const order = orderRows[0];
  if (!order) redirect("/admin/orders");
  if (order.status !== "paid") redirect("/admin/orders?error=invoice_not_paid");

  const existingRows = await db
    .select({ id: invoiceRecord.id, issuedAt: invoiceRecord.issuedAt })
    .from(invoiceRecord)
    .where(eq(invoiceRecord.orderId, order.id));
  const existing = existingRows[0];
  const now = new Date();
  const issuedAt = status === "issued" ? (existing?.issuedAt ?? now) : null;

  try {
    if (existing) {
      await db
        .update(invoiceRecord)
        .set({
          title,
          taxNo: nullable(taxNo),
          status: status as "not_required" | "pending" | "issued",
          invoiceNo: nullable(invoiceNo),
          issuedAt,
          remark: nullable(remark),
          operatorId: session.user.id,
          updatedAt: now,
        })
        .where(eq(invoiceRecord.id, existing.id));
    } else {
      await db.insert(invoiceRecord).values({
        id: randomUUID(),
        orderId: order.id,
        title,
        taxNo: nullable(taxNo),
        status: status as "not_required" | "pending" | "issued",
        invoiceNo: nullable(invoiceNo),
        issuedAt,
        remark: nullable(remark),
        operatorId: session.user.id,
      });
    }
  } catch (error) {
    console.error("Record invoice failed", error);
    redirect("/admin/orders?error=failed");
  }

  await writeAudit({
    actorId: session.user.id,
    action: "fee_order.invoice_update",
    targetType: "fee_order",
    targetId: order.id,
    diff: { orderNo: order.orderNo, status, title },
  });

  revalidatePath("/admin/orders");
  redirect("/admin/orders?ok=invoice");
}
