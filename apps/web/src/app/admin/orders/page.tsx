import type { Metadata } from "next";
import Link from "next/link";

import { desc, eq, feeOrder, member, memberType, payment, user } from "@qingjian/core";

import { confirmOrderPaymentAction } from "@/lib/member/order-actions";
import { getDb } from "@/lib/db";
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

function formatYuan(fen: number): string {
  return (fen / 100).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin("orders.view");
  const { ok, error } = await searchParams;
  const db = getDb();

  const [orders, pendingTransfers] = await Promise.all([
    db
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
      .leftJoin(user, eq(feeOrder.userId, user.id))
      .orderBy(desc(feeOrder.createdAt))
      .limit(100),
    db
      .select({ orderId: payment.orderId, payerNote: payment.payerNote })
      .from(payment)
      .where(eq(payment.status, "created")),
  ]);
  const noteByOrder = new Map(pendingTransfers.map((p) => [p.orderId, p.payerNote]));

  return (
    <div>
      <h1 className="font-serif-cn text-2xl font-bold">会费订单</h1>
      <p className="mt-1 text-sm text-ink/60">
        核对到账后点击「确认核销」，系统会自动记录收款流水并更新会员有效期。
      </p>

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
          暂无会费订单。会员可在会员中心生成缴费/续费订单。
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {orders.map(({ order, memberName, memberNo, typeName, userEmail }) => {
            const note = noteByOrder.get(order.id);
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
                        {order.purpose === "renewal" ? "续费" : order.purpose}
                      </span>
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
                    {order.status === "pending" && note ? (
                      <p className="mt-1.5 rounded-lg bg-bamboo/10 px-2.5 py-1.5 text-xs text-bamboo">
                        会员已提交转账信息：{note}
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
