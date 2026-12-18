import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { and, desc, eq, feeOrder, memberType, payment } from "@qingjian/core";

import { submitBankTransferAction } from "@/lib/member/order-actions";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { getBankTransferSettings } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "订单详情 · 青简会员中心" };

const statusLabels: Record<string, string> = {
  pending: "待支付",
  paid: "已支付",
  closed: "已关闭",
  cancelled: "已取消",
  refunded: "已退款",
};

function formatYuan(fen: number): string {
  return (fen / 100).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default async function MemberOrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ submitted?: string; error?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const { submitted, error } = await searchParams;
  const db = getDb();

  const rows = await db
    .select({ order: feeOrder, typeName: memberType.name })
    .from(feeOrder)
    .leftJoin(memberType, eq(feeOrder.memberTypeId, memberType.id))
    .where(eq(feeOrder.id, id));
  const row = rows[0];
  if (!row) notFound();
  if (row.order.userId !== user.id) redirect("/member/orders");
  const order = row.order;

  const payments = await db
    .select()
    .from(payment)
    .where(eq(payment.orderId, order.id))
    .orderBy(desc(payment.createdAt));
  const transfer = payments.find((p) => p.channel === "bank_transfer" && p.status === "created");

  const bankTransfer = await getBankTransferSettings();
  const accountName = bankTransfer.accountName || "请联系学会秘书处获取";
  const { bankName, accountNo } = bankTransfer;

  return (
    <div className="max-w-2xl">
      <p className="text-sm">
        <Link className="text-bamboo hover:underline" href="/member/orders">
          ← 返回会费订单
        </Link>
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif-cn text-2xl font-bold">订单详情</h1>
        <span
          className={`rounded-full px-3 py-1 text-xs font-medium ${
            order.status === "paid"
              ? "bg-bamboo/15 text-bamboo"
              : order.status === "pending"
                ? "bg-cinnabar/15 text-cinnabar"
                : "bg-ink/10 text-ink/55"
          }`}
        >
          {statusLabels[order.status] ?? order.status}
        </span>
      </div>

      <section className="mt-5 rounded-2xl border border-ink/10 bg-white/60 p-6">
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-ink/55">订单号</dt>
            <dd className="mt-0.5 font-semibold">{order.orderNo}</dd>
          </div>
          <div>
            <dt className="text-ink/55">金额</dt>
            <dd className="mt-0.5 font-semibold">¥ {formatYuan(order.amount)}</dd>
          </div>
          <div>
            <dt className="text-ink/55">会员类型</dt>
            <dd className="mt-0.5 font-semibold">{row.typeName ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-ink/55">覆盖有效期</dt>
            <dd className="mt-0.5 font-semibold">
              {order.periodStart && order.periodEnd
                ? `${order.periodStart} 至 ${order.periodEnd}`
                : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-ink/55">下单时间</dt>
            <dd className="mt-0.5">{order.createdAt.toLocaleString("zh-CN")}</dd>
          </div>
          <div>
            <dt className="text-ink/55">支付截止</dt>
            <dd className="mt-0.5">
              {order.expiresAt ? order.expiresAt.toLocaleString("zh-CN") : "—"}
            </dd>
          </div>
        </dl>
      </section>

      {order.status === "pending" ? (
        <>
          {submitted ? (
            <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">
              转账信息已提交，等待财务核对到账后核销。
            </p>
          ) : null}
          {error === "note" ? (
            <p className="mt-4 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar">
              请填写付款户名或转账备注（至少 2 个字符）。
            </p>
          ) : null}

          <section className="mt-5 rounded-2xl border border-ink/10 bg-white/60 p-6">
            <h2 className="font-serif-cn text-lg font-bold">在线支付（后续版本）</h2>
            <p className="mt-2 text-sm text-ink/65">
              v0.1 当前仅支持对公转账，由研究会财务核对到账后核销；微信支付与支付宝计划在后续版本接入。
            </p>
          </section>

          <section className="mt-4 rounded-2xl border border-ink/10 bg-white/60 p-6">
            <h2 className="font-serif-cn text-lg font-bold">对公转账</h2>
            <dl className="mt-3 space-y-1.5 text-sm text-ink/75">
              <div>
                <dt className="inline text-ink/55">收款户名：</dt>
                <dd className="inline font-medium">{accountName}</dd>
              </div>
              {bankName ? (
                <div>
                  <dt className="inline text-ink/55">开户行：</dt>
                  <dd className="inline font-medium">{bankName}</dd>
                </div>
              ) : null}
              {accountNo ? (
                <div>
                  <dt className="inline text-ink/55">账号：</dt>
                  <dd className="inline font-medium">{accountNo}</dd>
                </div>
              ) : null}
              <div>
                <dt className="inline text-ink/55">转账备注：</dt>
                <dd className="inline font-medium">请务必填写订单号 {order.orderNo}</dd>
              </div>
            </dl>

            {transfer ? (
              <div className="mt-4 rounded-xl bg-bamboo/10 px-4 py-3 text-sm text-bamboo">
                您已提交转账信息：{transfer.payerNote ?? "—"}。财务核对到账后将为您核销。
              </div>
            ) : (
              <form action={submitBankTransferAction} className="mt-4 space-y-3">
                <input type="hidden" name="orderId" value={order.id} />
                <label className="block text-sm font-medium text-ink/80" htmlFor="payerNote">
                  已转账？填写付款户名与转账备注
                </label>
                <input
                  id="payerNote"
                  name="payerNote"
                  required
                  minLength={2}
                  placeholder="例如：张三 转账，备注 QJ20261218-XXXXXX"
                  className="h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20"
                />
                <button
                  type="submit"
                  className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
                >
                  提交转账信息
                </button>
              </form>
            )}
          </section>
        </>
      ) : null}

      {order.status === "paid" ? (
        <section className="mt-5 rounded-2xl border border-bamboo/25 bg-bamboo/10 p-6 text-sm text-bamboo">
          该订单已支付完成
          {order.paidAt ? `（${order.paidAt.toLocaleString("zh-CN")}）` : ""}，会员有效期已更新。
          <div className="mt-3">
            <Link className="font-medium underline" href="/member">
              查看会员档案 →
            </Link>
          </div>
        </section>
      ) : null}

      {order.status === "closed" || order.status === "cancelled" ? (
        <p className="mt-5 rounded-xl bg-ink/5 px-4 py-3 text-sm text-ink/60">
          该订单已关闭，如需缴费请重新生成订单。
        </p>
      ) : null}
    </div>
  );
}
