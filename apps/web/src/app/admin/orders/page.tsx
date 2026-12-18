import type { Metadata } from "next";
import Link from "next/link";

import {
  ORDER_STATUSES,
  PAYMENT_CHANNELS,
  desc,
  eq,
  feeOrder,
  inArray,
  member,
  memberType,
  payment,
  user,
} from "@qingjian/core";

import { confirmOrderPaymentAction } from "@/lib/member/order-actions";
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
  await requireAdmin("orders.view");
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
        })
        .from(payment)
        .where(inArray(payment.orderId, orderIds))
    : [];
  const paymentByOrder = new Map<string, (typeof payments)[number]>();
  for (const row of payments) {
    paymentByOrder.set(row.orderId, selectPreferredPayment(paymentByOrder.get(row.orderId), row));
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif-cn text-2xl font-bold">会费订单</h1>
          <p className="mt-1 text-sm text-ink/60">
            共显示 {orders.length} 笔订单（最多显示 200 笔）。核对到账后点击「确认核销」，系统会自动记录收款流水并更新会员有效期。
          </p>
        </div>
        <Link
          href={`/admin/orders/export${filterQuery}`}
          className="inline-flex h-10 items-center rounded-full border border-ink/15 px-4 text-sm font-medium text-ink/80 hover:bg-ink/5"
        >
          导出 CSV
        </Link>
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
      {error ? (
        <p className="mt-4 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar">
          {error === "not_pending" ? "该订单已不是待支付状态，无法核销。" : "操作失败，请稍后重试。"}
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
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
