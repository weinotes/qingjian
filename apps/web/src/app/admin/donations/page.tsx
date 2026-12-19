/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";

import { desc, donation } from "@qingjian/core";

import { createDonationAction, deleteDonationAction } from "@/lib/admin/donation-actions";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "捐赠与赞助登记 · 青简管理后台" };

const methodLabels: Record<string, string> = {
  bank_transfer: "银行转账",
  cash: "现金",
  other: "其他",
};

function formatYuan(fen: number): string {
  return (fen / 100).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default async function AdminDonationsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin("payments.confirm_offline");
  const { ok, error } = await searchParams;
  const rows = await getDb().select().from(donation).orderBy(desc(donation.receivedAt), desc(donation.createdAt));
  const total = rows.reduce((sum, row) => sum + row.amount, 0);

  return (
    <div>
      <h1 className="font-serif-cn text-2xl font-bold">捐赠与赞助登记</h1>
      <p className="mt-1 text-sm text-ink/60">
        手工登记收到的捐赠与赞助（不接入募捐平台与在线支付）。累计 {rows.length} 笔，合计 ¥{" "}
        {formatYuan(total)}。
      </p>

      {ok === "created" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">捐赠记录已登记。</p>
      ) : null}
      {ok === "deleted" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">捐赠记录已删除。</p>
      ) : null}
      {error ? (
        <p className="mt-4 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
          {error === "amount" ? "金额格式不正确（元，最多两位小数且需大于 0）。" : "登记失败，请检查填写内容后重试。"}
        </p>
      ) : null}

      <section className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-5">
        <h2 className="font-serif-cn text-lg font-bold">新增捐赠 / 赞助记录</h2>
        <form action={createDonationAction} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-xs text-ink/55">
            捐赠人 / 单位（必填）
            <input
              name="donorName"
              required
              maxLength={120}
              placeholder="例如：某某文化公司"
              className="mt-1 h-10 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm text-ink outline-none focus:border-bamboo"
            />
          </label>
          <label className="text-xs text-ink/55">
            金额（元，必填）
            <input
              name="amountYuan"
              required
              inputMode="decimal"
              placeholder="例如：5000"
              className="mt-1 h-10 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm text-ink outline-none focus:border-bamboo"
            />
          </label>
          <label className="text-xs text-ink/55">
            到账日期
            <input
              name="receivedAt"
              type="date"
              className="mt-1 h-10 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm text-ink outline-none focus:border-bamboo"
            />
          </label>
          <label className="text-xs text-ink/55">
            方式
            <select
              name="method"
              defaultValue="bank_transfer"
              className="mt-1 h-10 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm text-ink outline-none focus:border-bamboo"
            >
              <option value="bank_transfer">银行转账</option>
              <option value="cash">现金</option>
              <option value="other">其他</option>
            </select>
          </label>
          <label className="text-xs text-ink/55">
            用途说明（可选）
            <input
              name="purpose"
              maxLength={200}
              placeholder="例如：年会专项 / 诗词出版物赞助"
              className="mt-1 h-10 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm text-ink outline-none focus:border-bamboo"
            />
          </label>
          <label className="text-xs text-ink/55">
            备注（可选）
            <input
              name="note"
              maxLength={500}
              className="mt-1 h-10 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm text-ink outline-none focus:border-bamboo"
            />
          </label>
          <div className="sm:col-span-2 lg:col-span-3">
            <button
              type="submit"
              className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
            >
              登记记录
            </button>
          </div>
        </form>
      </section>

      {rows.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-ink/20 bg-white/40 p-10 text-center text-sm text-ink/60">
          暂无捐赠 / 赞助记录。
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex flex-col gap-3 rounded-2xl border border-ink/10 bg-white/60 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-serif-cn text-lg font-bold">¥ {formatYuan(row.amount)}</span>
                  <span className="rounded-full bg-ink/5 px-2 py-0.5 text-xs text-ink/55">
                    {methodLabels[row.method] ?? row.method}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink/55">
                  {row.donorName}
                  {row.purpose ? ` · ${row.purpose}` : ""}
                  {row.receivedAt ? ` · 到账于 ${row.receivedAt}` : ""}
                  {row.note ? ` · ${row.note}` : ""}
                </p>
              </div>
              <form action={deleteDonationAction} className="shrink-0">
                <input type="hidden" name="id" value={row.id} />
                <button
                  type="submit"
                  className="rounded-full border border-cinnabar/30 px-3 py-1.5 text-xs font-medium text-cinnabar hover:bg-cinnabar/10"
                >
                  删除
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
