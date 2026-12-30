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
  buildOrderNo,
  computeMembershipPeriod,
  eq,
  feeOrder,
  inArray,
  member,
  memberType,
  payment,
} from "@qingjian/core";

import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { storeImageUpload } from "@/lib/media-store";
import { confirmOfflinePayment } from "@/lib/payments/offline";
import { requireAdmin, requireUser } from "@/lib/session";
import { getOrderExpirySettings } from "@/lib/site";

function todayShanghai(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
}

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function createRenewalOrderAction(): Promise<void> {
  const user = await requireUser();
  const db = getDb();

  const memberRows = await db.select().from(member).where(eq(member.userId, user.id));
  const record = memberRows[0];
  if (!record) redirect("/member");
  if (record.status === "suspended" || record.status === "resigned") {
    redirect("/member/orders?error=membership_inactive");
  }

  const pendingRows = await db
    .select({ id: feeOrder.id })
    .from(feeOrder)
    .where(
      and(
        eq(feeOrder.memberId, record.id),
        inArray(feeOrder.purpose, ["admission", "renewal"]),
        eq(feeOrder.status, "pending"),
      ),
    );
  if (pendingRows[0]) {
    redirect(`/member/orders/${pendingRows[0].id}`);
  }

  const typeRows = await db
    .select()
    .from(memberType)
    .where(eq(memberType.id, record.memberTypeId));
  const type = typeRows[0];
  if (!type) redirect("/member/orders?error=type_missing");

  const today = todayShanghai();
  const purpose = record.validUntil ? "renewal" : "admission";
  const period = computeMembershipPeriod({
    currentValidUntil: record.validUntil,
    today,
    durationMonths: type.durationMonths,
  });
  const orderId = randomUUID();
  const orderNo = buildOrderNo(today, orderId);
  const expirySettings = await getOrderExpirySettings();
  const expiresAt = new Date(
    Date.now() +
      (purpose === "admission"
        ? expirySettings.admissionDays * 24 * 60 * 60 * 1000
        : expirySettings.renewalMinutes * 60 * 1000),
  );

  await db.insert(feeOrder).values({
    id: orderId,
    orderNo,
    memberId: record.id,
    userId: user.id,
    memberTypeId: record.memberTypeId,
    purpose,
    periodStart: period.periodStart,
    periodEnd: period.periodEnd,
    amount: type.feeAmount,
    currency: "CNY",
    status: "pending",
    expiresAt,
    createdBy: user.id,
  });

  await writeAudit({
    actorId: user.id,
    action: "fee_order.create",
    targetType: "fee_order",
    targetId: orderId,
    diff: { orderNo, purpose, amount: type.feeAmount, periodEnd: period.periodEnd },
  });

  revalidatePath("/member/orders");
  revalidatePath("/admin/orders");
  redirect(`/member/orders/${orderId}`);
}

export async function submitBankTransferAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const orderId = field(formData, "orderId");
  const payerNote = field(formData, "payerNote").trim();
  if (!orderId) redirect("/member/orders");
  if (payerNote.length < 2) {
    redirect(`/member/orders/${orderId}?error=note`);
  }

  const db = getDb();
  const orderRows = await db.select().from(feeOrder).where(eq(feeOrder.id, orderId));
  const order = orderRows[0];
  if (!order || order.userId !== user.id) redirect("/member/orders");
  if (order.status !== "pending") redirect(`/member/orders/${orderId}`);

  const proof = formData.get("proof");
  let proofMediaId: string | null = null;
  if (proof instanceof File && proof.size > 0) {
    const stored = await storeImageUpload(proof, user.id);
    if (!stored.ok) redirect(`/member/orders/${orderId}?error=proof`);
    proofMediaId = stored.media.id;
  }

  const existing = await db
    .select({ id: payment.id, proofMediaId: payment.proofMediaId })
    .from(payment)
    .where(
      and(
        eq(payment.orderId, order.id),
        eq(payment.channel, "bank_transfer"),
        eq(payment.status, "created"),
      ),
    );

  if (existing[0]) {
    await db
      .update(payment)
      .set({
        payerNote,
        ...(proofMediaId ? { proofMediaId } : {}),
        updatedAt: new Date(),
      })
      .where(eq(payment.id, existing[0].id));
  } else {
    await db.insert(payment).values({
      id: randomUUID(),
      orderId: order.id,
      channel: "bank_transfer",
      channelTradeNo: `BT-${order.orderNo}`,
      amount: order.amount,
      status: "created",
      payerNote,
      proofMediaId,
    });
  }

  await writeAudit({
    actorId: user.id,
    action: "fee_order.transfer_submitted",
    targetType: "fee_order",
    targetId: order.id,
    diff: { orderNo: order.orderNo, payerNote, hasProof: Boolean(proofMediaId) },
  });

  revalidatePath(`/member/orders/${orderId}`);
  revalidatePath("/admin/orders");
  redirect(`/member/orders/${orderId}?submitted=1`);
}

export async function confirmOrderPaymentAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("payments.confirm_offline");
  const orderId = field(formData, "orderId");
  if (!orderId) redirect("/admin/orders");

  const result = await confirmOfflinePayment({ orderId, operatorId: session.user.id });
  if (result.status === "failed") redirect("/admin/orders?error=failed");
  if (result.status === "not_found") redirect("/admin/orders");
  if (result.status !== "paid") redirect("/admin/orders?error=not_pending");

  revalidatePath("/admin/orders");
  revalidatePath("/admin");
  revalidatePath("/admin/members");
  revalidatePath("/member/orders");
  revalidatePath(`/member/orders/${orderId}`);
  revalidatePath("/member");
  redirect("/admin/orders?ok=confirmed");
}
