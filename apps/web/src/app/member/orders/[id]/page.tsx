/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import QRCode from "qrcode";

import { desc, eq, feeOrder, getOrgPreset, media, memberType, payment } from "@qingjian/core";

import { submitBankTransferAction } from "@/lib/member/order-actions";
import { startAlipayPaymentAction, startWechatNativePaymentAction } from "@/lib/member/payment-actions";
import { CopyButton } from "@/components/copy-button";
import { getOnlinePaymentAvailability } from "@/lib/payments/channels";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { getBankTransferSettings, getSiteConfig } from "@/lib/site";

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
  searchParams: Promise<{ submitted?: string; error?: string; pay?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const { submitted, error, pay } = await searchParams;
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
  const proofRows = transfer?.proofMediaId
    ? await db.select({ storageKey: media.storageKey }).from(media).where(eq(media.id, transfer.proofMediaId))
    : [];
  const proofUrl = proofRows[0] ? `/uploads/${proofRows[0].storageKey}` : null;

  const [bankTransfer, site] = await Promise.all([getBankTransferSettings(), getSiteConfig()]);
  const orgTerm = getOrgPreset(site.type).terms.shortName;
  const accountName = bankTransfer.accountName || `请联系${orgTerm}秘书处获取`;
  const { bankName, accountNo } = bankTransfer;
  const availability = await getOnlinePaymentAvailability();
  const wechatPayment = payments.find((item) => item.channel === "wechat" && item.status === "created");
  const wechatCodeUrl =
    (wechatPayment?.rawPayload as { codeUrl?: string } | null)?.codeUrl ?? null;
  const wechatQrSvg = wechatCodeUrl
    ? await QRCode.toString(wechatCodeUrl, { type: "svg", margin: 1, width: 200, errorCorrectionLevel: "M" })
    : null;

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
            <dd className="mt-0.5 flex flex-wrap items-center gap-2 font-semibold">
              {order.orderNo}
              <CopyButton value={order.orderNo} label="复制订单号" />
            </dd>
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
          {pay === "alipay_return" ? (
            <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">
              支付结果确认中：如已完成支付，请稍候刷新本页查看订单状态。
            </p>
          ) : null}
          {error === "wechat_unavailable" || error === "alipay_unavailable" ? (
            <p className="mt-4 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar">
              该在线支付渠道尚未在服务器环境变量中配置，请使用对公转账。
            </p>
          ) : null}
          {error === "wechat_failed" ? (
            <p className="mt-4 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar">
              微信下单失败，请稍后重试或改用对公转账。
            </p>
          ) : null}
          {error === "note" ? (
            <p className="mt-4 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar">
              请填写付款户名或转账备注（至少 2 个字符）。
            </p>
          ) : null}
          {error === "proof" ? (
            <p className="mt-4 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar">
              转账凭证上传失败：仅支持 5 MB 以内的 JPG、PNG、WebP、GIF、AVIF 图片。
            </p>
          ) : null}

          <section className="mt-5 rounded-2xl border border-ink/10 bg-white/60 p-6">
            <h2 className="font-serif-cn text-lg font-bold">在线支付</h2>
            {availability.wechat || availability.alipay ? (
              <div className="mt-3 space-y-3">
                {availability.wechat ? (
                  wechatQrSvg && wechatCodeUrl ? (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                      <div
                        className="w-[200px] shrink-0 rounded-2xl border border-ink/10 bg-white p-2"
                        dangerouslySetInnerHTML={{ __html: wechatQrSvg }}
                        aria-label="微信支付二维码"
                      />
                      <div className="text-xs leading-relaxed text-ink/65">
                        <p className="font-medium text-ink/80">请使用微信扫一扫完成支付</p>
                        <p className="mt-1">支付成功后系统会自动入账并更新订单状态，一般无需额外操作。</p>
                        <p className="mt-2 break-all text-ink/50">{wechatCodeUrl}</p>
                        <a className="mt-2 inline-block text-bamboo underline" href={`/member/orders/${order.id}`}>
                          我已支付，刷新状态
                        </a>
                      </div>
                    </div>
                  ) : (
                    <form action={startWechatNativePaymentAction}>
                      <input type="hidden" name="orderId" value={order.id} />
                      <button
                        type="submit"
                        className="inline-flex h-10 items-center rounded-full bg-bamboo px-5 text-sm font-semibold text-paper hover:bg-bamboo/90"
                      >
                        使用微信扫码支付
                      </button>
                    </form>
                  )
                ) : null}
                {availability.alipay ? (
                  <form action={startAlipayPaymentAction}>
                    <input type="hidden" name="orderId" value={order.id} />
                    <button
                      type="submit"
                      className="inline-flex h-10 items-center rounded-full border border-ink/20 px-5 text-sm font-medium text-ink/80 hover:bg-ink/5"
                    >
                      前往支付宝支付
                    </button>
                    <p className="mt-1 text-xs text-ink/50">
                      微信内置浏览器不支持支付宝，请在系统浏览器中打开本页。
                    </p>
                  </form>
                ) : null}
              </div>
            ) : (
              <p className="mt-2 text-sm text-ink/65">
                当前站点未开通在线支付，请使用下方对公转账，由{orgTerm}财务核对到账后核销。
              </p>
            )}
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
            <div className="mt-3">
              <CopyButton
                value={[
                  `收款户名：${accountName}`,
                  bankName ? `开户行：${bankName}` : "",
                  accountNo ? `账号：${accountNo}` : "",
                  `转账备注：订单号 ${order.orderNo}`,
                ]
                  .filter(Boolean)
                  .join("\n")}
                label="一键复制收款信息"
              />
            </div>

            {transfer ? (
              <div className="mt-4 rounded-xl bg-bamboo/10 px-4 py-3 text-sm text-bamboo">
                您已提交转账信息：{transfer.payerNote ?? "—"}。财务核对到账后将为您核销。
                {proofUrl ? (
                  <a className="ml-2 underline" href={proofUrl} target="_blank" rel="noreferrer">
                    查看转账凭证
                  </a>
                ) : null}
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
                <label className="block text-sm font-medium text-ink/80" htmlFor="proof">
                  转账凭证截图（可选，5 MB 以内）
                  <input
                    id="proof"
                    name="proof"
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="mt-1.5 block w-full text-sm text-ink/70 file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-ink/10 file:px-4 file:py-2 file:text-sm file:font-medium file:text-ink hover:file:bg-ink/15"
                  />
                </label>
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
