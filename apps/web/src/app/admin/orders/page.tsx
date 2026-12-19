/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

import {
  ORDER_STATUSES,
  PAYMENT_CHANNELS,
  can,
  desc,
  eq,
  feeOrder,
  feeRefund,
  inArray,
  invoiceRecord,
  media,
  member,
  memberType,
  payment,
  sql,
  user,
} from "@qingjian/core";

import { confirmOrderPaymentAction } from "@/lib/member/order-actions";
import { recordInvoiceAction, registerRefundAction } from "@/lib/admin/finance-actions";
import { getDb } from "@/lib/db";
import {
  buildOrderWhere,
  orderFilterQuery,
  parseOrderFilters,
  selectPreferredPayment,
} from "@/lib/admin/order-utils";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "会费订单 · 青简管理后台" };

const statusLabels: Record<string, string> = {
  pending: "待支付 / 待核销",
  paid: "已支付",
  closed: "已关闭",
  cancelled: "已取消",
  refunded: "已退款",
};

const purposeLabels: Record<string, string> = {
  admission: "入会费",
  renewal: "续费",
  event: "活动费",
};

const channelLabels: Record<string, string> = {
  bank_transfer: "对公转账",
  manual: "人工核销",
  wechat: "微信支付",
  alipay: "支付宝",
};

const errorMessages: Record<string, string> = {
  not_pending: "该订单已不是待支付状态，无法核销。",
  refund_reason: "请填写退费原因（2–300 个字符）。",
  refund_amount: "退费仅支持按实收金额全额登记，请勿修改金额。",
  refund_no_payment: "未找到该订单的已支付流水，无法登记退费。",
  invoice_title: "请填写发票抬头（不超过 200 个字符）。",
  invoice_state: "开票信息不合法，请检查状态、发票号、税号与备注长度。",
  invoice_no: "开票状态为「已开票」时必须填写发票号。",
  invoice_not_paid: "只有已支付的订单才能登记开票信息。",
  proof: "凭证图片上传失败：仅支持 5 MB 以内的 JPG、PNG、WebP、GIF、AVIF 图片。",
};

const invoiceStatusLabels: Record<string, string> = {
  not_required: "无需开票",
  pending: "待开票",
  issued: "已开票",
};

function formatYuan(fen: number): string {
  return (fen / 100).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{
    ok?: string;
    error?: string;
    q?: string;
    status?: string;
    channel?: string;
    from?: string;
    to?: string;
  }>;
}) {
  const session = await requireAdmin("orders.view");
  const canRefund = can(session.roles, "payments.refund");
  const canInvoice = can(session.roles, "invoices.manage");
  const query = await searchParams;
  const { ok, error } = query;
  const filters = parseOrderFilters(query);
  const filterQuery = orderFilterQuery(filters);
  const where = buildOrderWhere(filters);
  const db = getDb();

  const baseQuery = db
    .select({
      order: feeOrder,
      memberName: member.name,
      memberNo: member.memberNo,
      typeName: memberType.name,
      userEmail: user.email,
    })
    .from(feeOrder)
    .leftJoin(member, eq(feeOrder.memberId, member.id))
    .leftJoin(memberType, eq(feeOrder.memberTypeId, memberType.id))
    .leftJoin(user, eq(feeOrder.userId, user.id));
  const orders = await (where ? baseQuery.where(where) : baseQuery)
    .orderBy(desc(feeOrder.createdAt))
    .limit(200);

  const orderIds = orders.map(({ order }) => order.id);
  const payments = orderIds.length
    ? await db
        .select({
          orderId: payment.orderId,
          channel: payment.channel,
          status: payment.status,
          payerNote: payment.payerNote,
          updatedAt: payment.updatedAt,
          proofKey: sql<string | null>`${media.storageKey}`,
        })
        .from(payment)
        .leftJoin(media, eq(payment.proofMediaId, media.id))
        .where(inArray(payment.orderId, orderIds))
    : [];
  const paymentByOrder = new Map<string, (typeof payments)[number]>();
  for (const row of payments) {
    paymentByOrder.set(row.orderId, selectPreferredPayment(paymentByOrder.get(row.orderId), row));
  }

  const [refundRows, invoiceRows] = orderIds.length
    ? await Promise.all([
        db
          .select({
            orderId: feeRefund.orderId,
            amount: feeRefund.amount,
            reason: feeRefund.reason,
            channelNote: feeRefund.channelNote,
            refundedAt: feeRefund.refundedAt,
            proofKey: sql<string | null>`${media.storageKey}`,
          })
          .from(feeRefund)
          .leftJoin(media, eq(feeRefund.proofMediaId, media.id))
          .where(inArray(feeRefund.orderId, orderIds)),
        db.select().from(invoiceRecord).where(inArray(invoiceRecord.orderId, orderIds)),
      ])
    : [[], []];
  const refundByOrder = new Map(refundRows.map((row) => [row.orderId, row]));
  const invoiceByOrder = new Map(invoiceRows.map((row) => [row.orderId, row]));

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif-cn text-2xl font-bold">会费订单</h1>
          <p className="mt-1 text-sm text-ink/60">
            共显示 {orders.length} 笔订单（最多显示 200 笔）。核对到账后点击「确认核销」，系统会自动记录收款流水并更新会员有效期。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/admin/orders/export${filterQuery}`}
            className="inline-flex h-10 items-center rounded-full border border-ink/15 px-4 text-sm font-medium text-ink/80 hover:bg-ink/5"
          >
            导出 CSV
          </Link>
          {canInvoice ? (
            <Link
              href="/admin/orders/invoices/export"
              className="inline-flex h-10 items-center rounded-full border border-ink/15 px-4 text-sm font-medium text-ink/80 hover:bg-ink/5"
            >
              导出开票清单
            </Link>
          ) : null}
        </div>
      </div>

      <form
        action="/admin/orders"
        className="mt-5 grid gap-3 rounded-2xl border border-ink/10 bg-white/60 p-4 sm:grid-cols-2 lg:grid-cols-6"
      >
        <input
          name="q"
          defaultValue={filters.q ?? ""}
          placeholder="订单号 / 姓名 / 编号 / 邮箱"
          className="h-10 rounded-xl border border-ink/15 bg-white px-3 text-sm outline-none focus:border-bamboo lg:col-span-2"
        />
        <select
          name="status"
          defaultValue={filters.status ?? ""}
          aria-label="订单状态"
          className="h-10 rounded-xl border border-ink/15 bg-white px-3 text-sm outline-none focus:border-bamboo"
        >
          <option value="">全部状态</option>
          {ORDER_STATUSES.map((status) => (
            <option key={status} value={status}>
              {statusLabels[status] ?? status}
            </option>
          ))}
        </select>
        <select
          name="channel"
          defaultValue={filters.channel ?? ""}
          aria-label="支付渠道"
          className="h-10 rounded-xl border border-ink/15 bg-white px-3 text-sm outline-none focus:border-bamboo"
        >
          <option value="">全部渠道</option>
          {PAYMENT_CHANNELS.map((channel) => (
            <option key={channel} value={channel}>
              {channelLabels[channel] ?? channel}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1.5 text-xs text-ink/55">
          从
          <input
            type="date"
            name="from"
            defaultValue={filters.from ?? ""}
            className="h-10 min-w-0 flex-1 rounded-xl border border-ink/15 bg-white px-2 text-sm text-ink outline-none focus:border-bamboo"
          />
        </label>
        <label className="flex items-center gap-1.5 text-xs text-ink/55">
          至
          <input
            type="date"
            name="to"
            defaultValue={filters.to ?? ""}
            className="h-10 min-w-0 flex-1 rounded-xl border border-ink/15 bg-white px-2 text-sm text-ink outline-none focus:border-bamboo"
          />
        </label>
        <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-6">
          <button
            type="submit"
            className="inline-flex h-9 items-center rounded-full bg-ink px-4 text-xs font-semibold text-paper hover:bg-ink/90"
          >
            筛选
          </button>
          {filterQuery ? (
            <Link className="text-xs text-ink/55 hover:text-ink" href="/admin/orders">
              重置条件
            </Link>
          ) : null}
        </div>
      </form>

      {ok === "confirmed" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">
          核销成功，会员有效期已更新。
        </p>
      ) : null}
      {ok === "refunded" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">
          退费已登记，订单与流水状态已更新为已退款。会员有效期不会自动回退，如需调整请到会员档案中修改。
        </p>
      ) : null}
      {ok === "invoice" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">
          开票信息已保存。
        </p>
      ) : null}
      {error ? (
        <p className="mt-4 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar">
          {errorMessages[error] ?? "操作失败，请稍后重试。"}
        </p>
      ) : null}

      {orders.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-ink/20 bg-white/40 p-10 text-center text-sm text-ink/60">
          {filterQuery ? "没有符合当前条件的会费订单。" : "暂无会费订单。会员可在会员中心生成缴费/续费订单。"}
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {orders.map(({ order, memberName, memberNo, typeName, userEmail }) => {
            const latestPayment = paymentByOrder.get(order.id);
            const refund = refundByOrder.get(order.id);
            const invoice = invoiceByOrder.get(order.id);
            return (
              <li key={order.id} className="rounded-2xl border border-ink/10 bg-white/60 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-serif-cn text-lg font-bold">
                        ¥ {formatYuan(order.amount)}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          order.status === "paid"
                            ? "bg-bamboo/15 text-bamboo"
                            : order.status === "pending"
                              ? "bg-cinnabar/15 text-cinnabar"
                              : "bg-ink/10 text-ink/55"
                        }`}
                      >
                        {statusLabels[order.status] ?? order.status}
                      </span>
                      <span className="rounded-full bg-ink/5 px-2 py-0.5 text-xs text-ink/55">
                        {purposeLabels[order.purpose] ?? order.purpose}
                      </span>
                      {latestPayment ? (
                        <span className="rounded-full bg-ink/5 px-2 py-0.5 text-xs text-ink/55">
                          {channelLabels[latestPayment.channel] ?? latestPayment.channel}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-ink/55">
                      {memberName ?? "—"}
                      {memberNo ? `（${memberNo}）` : ""} · {typeName ?? "—"}
                      {userEmail ? ` · ${userEmail}` : ""}
                    </p>
                    <p className="mt-0.5 text-xs text-ink/55">
                      订单号 {order.orderNo}
                      {order.periodStart && order.periodEnd
                        ? ` · 覆盖 ${order.periodStart} 至 ${order.periodEnd}`
                        : ""}
                      {order.paidAt ? ` · 支付于 ${order.paidAt.toLocaleString("zh-CN")}` : ""}
                    </p>
                    {order.status === "pending" && latestPayment?.payerNote ? (
                      <p className="mt-1.5 rounded-lg bg-bamboo/10 px-2.5 py-1.5 text-xs text-bamboo">
                        会员已提交转账信息：{latestPayment.payerNote}
                        {latestPayment.proofKey ? (
                          <a
                            className="ml-2 underline"
                            href={`/uploads/${latestPayment.proofKey}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            查看凭证
                          </a>
                        ) : null}
                      </p>
                    ) : null}
                    {refund ? (
                      <p className="mt-1.5 rounded-lg bg-ink/5 px-2.5 py-1.5 text-xs text-ink/65">
                        已退费 ¥ {formatYuan(refund.amount)}
                        {refund.reason ? ` · ${refund.reason}` : ""}
                        {refund.channelNote ? ` · ${refund.channelNote}` : ""}
                        {refund.refundedAt ? ` · ${refund.refundedAt.toLocaleString("zh-CN")}` : ""}
                        {refund.proofKey ? (
                          <a
                            className="ml-2 underline"
                            href={`/uploads/${refund.proofKey}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            查看退费凭证
                          </a>
                        ) : null}
                      </p>
                    ) : null}
                    {invoice ? (
                      <p className="mt-1.5 rounded-lg bg-ink/5 px-2.5 py-1.5 text-xs text-ink/65">
                        开票：{invoiceStatusLabels[invoice.status] ?? invoice.status} · {invoice.title}
                        {invoice.taxNo ? ` · 税号 ${invoice.taxNo}` : ""}
                        {invoice.invoiceNo ? ` · 发票号 ${invoice.invoiceNo}` : ""}
                        {invoice.issuedAt
                          ? ` · 开具于 ${invoice.issuedAt.toLocaleString("zh-CN")}`
                          : ""}
                      </p>
                    ) : null}
                  </div>
                  {order.status === "pending" ? (
                    <form action={confirmOrderPaymentAction} className="shrink-0">
                      <input type="hidden" name="orderId" value={order.id} />
                      <button
                        type="submit"
                        className="inline-flex h-9 items-center rounded-full bg-ink px-4 text-xs font-semibold text-paper hover:bg-ink/90"
                      >
                        确认核销
                      </button>
                    </form>
                  ) : null}
                </div>
                {order.status === "paid" && (canRefund || canInvoice) ? (
                  <div className="mt-3 space-y-2 border-t border-ink/10 pt-3 text-xs">
                    {canRefund ? (
                      <details>
                        <summary className="cursor-pointer font-medium text-ink/70">退费登记</summary>
                        <form action={registerRefundAction} className="mt-2 grid gap-2 sm:grid-cols-2">
                          <input type="hidden" name="orderId" value={order.id} />
                          <div className="text-ink/55">
                            退费金额（按实收全额登记）
                            <input type="hidden" name="amount" value={(order.amount / 100).toFixed(2)} />
                            <span className="mt-1 flex h-9 w-full items-center rounded-lg border border-ink/10 bg-paper/60 px-2.5 text-sm text-ink/70">
                              ¥{(order.amount / 100).toFixed(2)}
                            </span>
                          </div>
                          <label className="text-ink/55">
                            退费渠道说明（可选）
                            <input
                              name="channelNote"
                              maxLength={120}
                              placeholder="例如：原路退回 / 线下转账"
                              className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-2.5 text-sm outline-none focus:border-bamboo"
                            />
                          </label>
                          <label className="text-ink/55 sm:col-span-2">
                            退费原因（必填）
                            <input
                              name="reason"
                              required
                              minLength={2}
                              maxLength={300}
                              placeholder="例如：重复缴费 / 会员退会"
                              className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-2.5 text-sm outline-none focus:border-bamboo"
                            />
                          </label>
                          <label className="text-ink/55 sm:col-span-2">
                            退费凭证截图（可选，5 MB 以内）
                            <input
                              name="proof"
                              type="file"
                              accept="image/*"
                              className="mt-1 block w-full text-xs text-ink/70 file:mr-2 file:cursor-pointer file:rounded-full file:border-0 file:bg-ink/10 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-ink hover:file:bg-ink/15"
                            />
                          </label>
                          <p className="text-xs leading-relaxed text-ink/50 sm:col-span-2">
                            退费会将订单与已支付流水置为「已退款」并通知会员；会员有效期不自动回退，如需退会请在会员档案中调整状态。
                          </p>
                          <div className="sm:col-span-2">
                            <button
                              type="submit"
                              className="h-9 rounded-full border border-cinnabar/40 px-4 text-xs font-medium text-cinnabar hover:bg-cinnabar/10"
                            >
                              确认登记退费
                            </button>
                          </div>
                        </form>
                      </details>
                    ) : null}
                    {canInvoice ? (
                      <details>
                        <summary className="cursor-pointer font-medium text-ink/70">
                          {invoice ? "修改开票信息" : "开票登记"}
                        </summary>
                        <form action={recordInvoiceAction} className="mt-2 grid gap-2 sm:grid-cols-2">
                          <input type="hidden" name="orderId" value={order.id} />
                          <label className="text-ink/55">
                            发票抬头（必填）
                            <input
                              name="title"
                              required
                              maxLength={200}
                              defaultValue={invoice?.title ?? memberName ?? ""}
                              className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-2.5 text-sm outline-none focus:border-bamboo"
                            />
                          </label>
                          <label className="text-ink/55">
                            税号（可选）
                            <input
                              name="taxNo"
                              maxLength={60}
                              defaultValue={invoice?.taxNo ?? ""}
                              className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-2.5 text-sm outline-none focus:border-bamboo"
                            />
                          </label>
                          <label className="text-ink/55">
                            开票状态
                            <select
                              name="status"
                              defaultValue={invoice?.status ?? "pending"}
                              className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-2.5 text-sm outline-none focus:border-bamboo"
                            >
                              <option value="pending">待开票</option>
                              <option value="issued">已开票</option>
                              <option value="not_required">无需开票</option>
                            </select>
                          </label>
                          <label className="text-ink/55">
                            发票号（已开票时必填）
                            <input
                              name="invoiceNo"
                              maxLength={80}
                              defaultValue={invoice?.invoiceNo ?? ""}
                              className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-2.5 text-sm outline-none focus:border-bamboo"
                            />
                          </label>
                          <label className="text-ink/55 sm:col-span-2">
                            备注（可选）
                            <input
                              name="remark"
                              maxLength={300}
                              defaultValue={invoice?.remark ?? ""}
                              className="mt-1 h-9 w-full rounded-lg border border-ink/15 bg-white px-2.5 text-sm outline-none focus:border-bamboo"
                            />
                          </label>
                          <div className="sm:col-span-2">
                            <button
                              type="submit"
                              className="h-9 rounded-full bg-ink px-4 text-xs font-semibold text-paper hover:bg-ink/90"
                            >
                              保存开票信息
                            </button>
                          </div>
                        </form>
                      </details>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
