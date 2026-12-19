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
  buildAlipayPagePayUrl,
  createWechatNativeOrder,
  eq,
  feeOrder,
  payment,
  resolveAlipayConfig,
  resolveWechatPayConfig,
} from "@qingjian/core";

import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { publicBaseUrl } from "@/lib/payments/channels";
import { requireUser } from "@/lib/session";

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

async function loadOwnedPendingOrder(orderId: string) {
  const user = await requireUser();
  if (!orderId) redirect("/member/orders");
  const db = getDb();
  const rows = await db.select().from(feeOrder).where(eq(feeOrder.id, orderId));
  const order = rows[0];
  if (!order || order.userId !== user.id) redirect("/member/orders");
  if (order.status !== "pending") redirect(`/member/orders/${orderId}`);
  return { user, db, order };
}

export async function startWechatNativePaymentAction(formData: FormData): Promise<void> {
  const orderId = field(formData, "orderId").trim();
  const { user, db, order } = await loadOwnedPendingOrder(orderId);
  const config = resolveWechatPayConfig(process.env);
  if (!config) redirect(`/member/orders/${orderId}?error=wechat_unavailable`);

  const notifyUrl = config.notifyUrl || `${publicBaseUrl()}/api/payments/callback/wechat`;
  const result = await createWechatNativeOrder(config, {
    orderNo: order.orderNo,
    description: order.remark ?? `青简会费订单 ${order.orderNo}`,
    amountFen: order.amount,
    notifyUrl,
  });
  if (!result.ok || !result.codeUrl) {
    console.error("Wechat native order failed", result.error);
    redirect(`/member/orders/${orderId}?error=wechat_failed`);
  }

  const channelTradeNo = `WX-${order.orderNo}`;
  const existing = await db
    .select({ id: payment.id })
    .from(payment)
    .where(
      and(
        eq(payment.orderId, order.id),
        eq(payment.channel, "wechat"),
        eq(payment.channelTradeNo, channelTradeNo),
      ),
    );
  const rawPayload = { orderNo: order.orderNo, codeUrl: result.codeUrl };
  if (existing[0]) {
    await db
      .update(payment)
      .set({ status: "created", amount: order.amount, rawPayload, updatedAt: new Date() })
      .where(eq(payment.id, existing[0].id));
  } else {
    await db.insert(payment).values({
      id: randomUUID(),
      orderId: order.id,
      channel: "wechat",
      channelTradeNo,
      amount: order.amount,
      status: "created",
      rawPayload,
    });
  }

  await writeAudit({
    actorId: user.id,
    action: "fee_order.online_payment_started",
    targetType: "fee_order",
    targetId: order.id,
    diff: { channel: "wechat", orderNo: order.orderNo },
  });

  revalidatePath(`/member/orders/${orderId}`);
  revalidatePath("/admin/orders");
  redirect(`/member/orders/${orderId}?pay=wechat`);
}

export async function startAlipayPaymentAction(formData: FormData): Promise<void> {
  const orderId = field(formData, "orderId").trim();
  const { user, db, order } = await loadOwnedPendingOrder(orderId);
  const config = resolveAlipayConfig(process.env);
  if (!config) redirect(`/member/orders/${orderId}?error=alipay_unavailable`);

  const base = publicBaseUrl();
  const url = buildAlipayPagePayUrl(config, {
    orderNo: order.orderNo,
    subject: order.remark ?? `青简会费订单 ${order.orderNo}`,
    totalFen: order.amount,
    notifyUrl: `${base}/api/payments/callback/alipay`,
    returnUrl: `${base}/member/orders/${orderId}?pay=alipay_return`,
  });

  const channelTradeNo = `ALI-${order.orderNo}`;
  const existing = await db
    .select({ id: payment.id })
    .from(payment)
    .where(
      and(
        eq(payment.orderId, order.id),
        eq(payment.channel, "alipay"),
        eq(payment.channelTradeNo, channelTradeNo),
      ),
    );
  if (existing[0]) {
    await db
      .update(payment)
      .set({ status: "created", amount: order.amount, updatedAt: new Date() })
      .where(eq(payment.id, existing[0].id));
  } else {
    await db.insert(payment).values({
      id: randomUUID(),
      orderId: order.id,
      channel: "alipay",
      channelTradeNo,
      amount: order.amount,
      status: "created",
      rawPayload: { orderNo: order.orderNo },
    });
  }

  await writeAudit({
    actorId: user.id,
    action: "fee_order.online_payment_started",
    targetType: "fee_order",
    targetId: order.id,
    diff: { channel: "alipay", orderNo: order.orderNo },
  });

  redirect(url);
}
