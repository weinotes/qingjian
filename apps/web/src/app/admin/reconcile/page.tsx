/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";

import { and, desc, eq, feeOrder, inArray, payment, paymentReconcileRun } from "@qingjian/core";

import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "支付对账 · 青简管理后台" };

const channelLabels: Record<string, string> = {
  wechat: "微信支付",
  alipay: "支付宝",
};

function formatYuan(fen: number): string {
  return (fen / 100).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default async function AdminReconcilePage() {
  await requireAdmin("orders.view");
  const db = getDb();
  const [runs, pending] = await Promise.all([
    db
      .select()
      .from(paymentReconcileRun)
      .orderBy(desc(paymentReconcileRun.startedAt))
      .limit(10),
    db
      .select({
        paymentId: payment.id,
        channel: payment.channel,
        amount: payment.amount,
        createdAt: payment.createdAt,
        orderNo: feeOrder.orderNo,
      })
      .from(payment)
      .innerJoin(feeOrder, eq(payment.orderId, feeOrder.id))
      .where(and(eq(payment.status, "created"), inArray(payment.channel, ["wechat", "alipay"])))
      .orderBy(desc(payment.createdAt))
      .limit(50),
  ]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif-cn text-2xl font-bold">支付对账</h1>
        <a
          href="/admin/reconcile/export"
          className="inline-flex h-10 items-center rounded-full border border-ink/15 px-4 text-sm font-medium text-ink/80 hover:bg-ink/5"
        >
          导出对账记录
        </a>
      </div>
      <p className="mt-1 text-sm text-ink/60">
        后台任务 <code className="rounded bg-ink/5 px-1">payments.reconcile</code> 每日 03:30 主动查询近 7 天待支付的在线支付订单：渠道已成功且金额一致则自动补单入账；渠道已关闭或不存在则关闭本地待支付流水；金额不一致或查询失败会记录在下方「异常」。需在环境变量中配置 <code className="rounded bg-ink/5 px-1">WECHAT_PAY_*</code> 或 <code className="rounded bg-ink/5 px-1">ALIPAY_*</code> 才会真正查询渠道。
      </p>

      <section className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-5">
        <h2 className="font-serif-cn text-lg font-bold">最近对账运行</h2>
        {runs.length === 0 ? (
          <p className="mt-3 text-sm text-ink/55">尚无对账记录。启用 worker 后每日自动执行，也可用 WORKER_RUN_ONCE=payments.reconcile 手动触发一次。</p>
        ) : (
          <ul className="mt-4 space-y-3 text-sm">
            {runs.map((run) => (
              <li key={run.id} className="rounded-xl border border-ink/10 bg-paper/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-ink">
                    {run.startedAt.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}
                  </span>
                  <span className="text-xs text-ink/60">
                    检查 {run.checked} · 补单 {run.recovered} · 关闭 {run.closed} · 异常 {run.mismatches.length}
                  </span>
                </div>
                {run.error ? (
                  <p className="mt-2 rounded-lg bg-cinnabar/10 px-3 py-1.5 text-xs text-cinnabar">{run.error}</p>
                ) : null}
                {run.mismatches.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-xs text-ink/65">
                    {run.mismatches.slice(0, 20).map((item, index) => (
                      <li key={`${run.id}-${index}`} className="rounded-lg bg-white/70 px-3 py-1.5">
                        {item.orderNo ? `${item.orderNo} · ` : ""}
                        {channelLabels[item.channel] ?? item.channel}：{item.reason}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-4 rounded-2xl border border-ink/10 bg-white/60 p-5">
        <h2 className="font-serif-cn text-lg font-bold">待支付的在线支付流水（{pending.length}）</h2>
        {pending.length === 0 ? (
          <p className="mt-3 text-sm text-ink/55">当前没有等待回调或查询的在线支付流水。</p>
        ) : (
          <ul className="mt-4 space-y-2 text-sm">
            {pending.map((item) => (
              <li
                key={item.paymentId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-paper/70 px-3 py-2"
              >
                <span>
                  <span className="font-medium">{item.orderNo}</span> ·{" "}
                  {channelLabels[item.channel] ?? item.channel}
                </span>
                <span className="text-xs text-ink/60">
                  ¥ {formatYuan(item.amount)} · 发起于{" "}
                  {item.createdAt.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
