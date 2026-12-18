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
  member,
  memberType,
  payment,
  user,
} from "@qingjian/core";

import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { storeImageUpload } from "@/lib/media-store";
import { notifyUser } from "@/lib/notify";
import { requireAdmin, requireUser } from "@/lib/session";
import { emitWebhook } from "@/lib/webhooks";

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

  const pendingRows = await db
    .select({ id: feeOrder.id })
    .from(feeOrder)
    .where(
      and(
        eq(feeOrder.memberId, record.id),
        eq(feeOrder.purpose, "renewal"),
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
  const period = computeMembershipPeriod({
    currentValidUntil: record.validUntil,
    today,
    durationMonths: type.durationMonths,
  });
  const orderId = randomUUID();
  const orderNo = buildOrderNo(today, orderId);
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

  await db.insert(feeOrder).values({
    id: orderId,
    orderNo,
    memberId: record.id,
    userId: user.id,
    memberTypeId: record.memberTypeId,
    purpose: "renewal",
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
    diff: { orderNo, amount: type.feeAmount, periodEnd: period.periodEnd },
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

  const db = getDb();
  const orderRows = await db.select().from(feeOrder).where(eq(feeOrder.id, orderId));
  const order = orderRows[0];
  if (!order || order.status !== "pending") {
    redirect("/admin/orders?error=not_pending");
  }

  const now = new Date();
  try {
    await db.transaction(async (tx) => {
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
          .set({ status: "paid", paidAt: now, operatorId: session.user.id, updatedAt: now })
          .where(eq(payment.id, pendingPayment[0].id));
      } else {
        await tx.insert(payment).values({
          id: randomUUID(),
          orderId: order.id,
          channel: "manual",
          channelTradeNo: `MANUAL-${order.orderNo}`,
          amount: order.amount,
          status: "paid",
          operatorId: session.user.id,
          paidAt: now,
        });
      }

      await tx
        .update(feeOrder)
        .set({ status: "paid", paidAt: now, updatedAt: now })
        .where(eq(feeOrder.id, order.id));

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
    });
  } catch {
    redirect("/admin/orders?error=failed");
  }

  await writeAudit({
    actorId: session.user.id,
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

  revalidatePath("/admin/orders");
  revalidatePath("/admin");
  revalidatePath("/admin/members");
  revalidatePath("/member/orders");
  revalidatePath(`/member/orders/${order.id}`);
  revalidatePath("/member");
  redirect("/admin/orders?ok=confirmed");
}
