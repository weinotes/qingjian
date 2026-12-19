/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";

import { desc, eq, WEBHOOK_EVENTS, webhookDelivery, webhookEndpoint } from "@qingjian/core";

import {
  addWebhookEndpointAction,
  deleteWebhookEndpointAction,
  pingWebhookEndpointAction,
  toggleWebhookEndpointAction,
} from "@/lib/admin/webhook-actions";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Webhook · 青简管理后台" };

const eventLabels: Record<string, string> = {
  "member.approved": "会员审核通过",
  "member.rejected": "会员审核驳回",
  "order.paid": "订单确认收款（人工核销 / 在线支付）",
  "activity.registration": "活动报名 / 候补 / 递补",
  "paper.reviewed": "征文评审结果",
};

const subscribableEvents = WEBHOOK_EVENTS.filter((event) => event !== "ping");

export default async function AdminWebhooksPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; secret?: string }>;
}) {
  await requireAdmin("settings.manage");
  const { ok, error, secret } = await searchParams;
  const db = getDb();
  const [endpoints, deliveries] = await Promise.all([
    db.select().from(webhookEndpoint).orderBy(desc(webhookEndpoint.createdAt)),
    db
      .select({
        delivery: webhookDelivery,
        url: webhookEndpoint.url,
      })
      .from(webhookDelivery)
      .leftJoin(webhookEndpoint, eq(webhookDelivery.endpointId, webhookEndpoint.id))
      .orderBy(desc(webhookDelivery.createdAt))
      .limit(20),
  ]);

  return (
    <div>
      <h1 className="font-serif-cn text-2xl font-bold">Webhook</h1>
      <p className="mt-1 text-sm text-ink/60">
        在业务事件发生时向外部系统推送 JSON。每次请求带 <code className="rounded bg-ink/5 px-1">X-Qingjian-Event</code> 与{" "}
        <code className="rounded bg-ink/5 px-1">X-Qingjian-Signature: sha256=HMAC(secret, body)</code>，接收方据此验签。
      </p>

      {ok === "added" && secret ? (
        <div className="mt-4 rounded-xl bg-bamboo/10 px-4 py-3 text-sm text-bamboo" role="status">
          <p>Webhook 已添加。签名密钥：</p>
          <code className="mt-1 block break-all rounded-lg bg-white/70 px-3 py-2 text-xs text-ink">{secret}</code>
        </div>
      ) : null}
      {ok === "added" && !secret ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">Webhook 已添加。</p>
      ) : null}
      {ok === "toggled" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">启用状态已更新。</p>
      ) : null}
      {ok === "deleted" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">Webhook 已删除。</p>
      ) : null}
      {ok === "ping" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">测试事件发送成功。</p>
      ) : null}
      {ok === "ping_failed" ? (
        <p className="mt-4 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
          测试事件发送失败，请到下方投递记录查看原因。
        </p>
      ) : null}
      {error ? (
        <p className="mt-4 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
          {error === "url"
            ? "请填写合法的 http(s) 地址。"
            : error === "events"
              ? "请至少勾选一个订阅事件。"
              : "操作失败，请稍后重试。"}
        </p>
      ) : null}

      <section className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-5">
        <h2 className="font-serif-cn text-lg font-bold">添加 Webhook</h2>
        <form action={addWebhookEndpointAction} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-ink/55">
              推送地址（http/https）
              <input
                name="url"
                required
                placeholder="https://example.org/hooks/qingjian"
                className="mt-1 h-10 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm text-ink outline-none focus:border-bamboo"
              />
            </label>
            <label className="text-xs text-ink/55">
              签名密钥（可选，留空自动生成）
              <input
                name="secret"
                maxLength={120}
                placeholder="例如：whsec_xxx"
                className="mt-1 h-10 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm text-ink outline-none focus:border-bamboo"
              />
            </label>
          </div>
          <fieldset className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-ink/70">
            <legend className="text-xs text-ink/55">订阅事件（至少选一个）</legend>
            {subscribableEvents.map((event) => (
              <label key={event} className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  name="events"
                  value={event}
                  className="h-4 w-4 rounded border-ink/25 accent-bamboo"
                />
                {eventLabels[event] ?? event}
              </label>
            ))}
          </fieldset>
          <button
            type="submit"
            className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
          >
            添加 Webhook
          </button>
        </form>
      </section>

      {endpoints.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-ink/20 bg-white/40 p-10 text-center text-sm text-ink/60">
          还没有配置 Webhook。
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {endpoints.map((endpoint) => (
            <li
              key={endpoint.id}
              className="flex flex-col gap-3 rounded-2xl border border-ink/10 bg-white/60 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="break-all text-sm font-medium text-ink">{endpoint.url}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      endpoint.isActive ? "bg-bamboo/15 text-bamboo" : "bg-ink/10 text-ink/55"
                    }`}
                  >
                    {endpoint.isActive ? "启用" : "停用"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink/55">
                  订阅：{endpoint.events.map((event) => eventLabels[event] ?? event).join("、")}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <form action={pingWebhookEndpointAction}>
                  <input type="hidden" name="id" value={endpoint.id} />
                  <button
                    type="submit"
                    className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-medium text-ink/80 hover:bg-ink/5"
                  >
                    发送测试
                  </button>
                </form>
                <form action={toggleWebhookEndpointAction}>
                  <input type="hidden" name="id" value={endpoint.id} />
                  <button
                    type="submit"
                    className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-medium text-ink/80 hover:bg-ink/5"
                  >
                    {endpoint.isActive ? "停用" : "启用"}
                  </button>
                </form>
                <form action={deleteWebhookEndpointAction}>
                  <input type="hidden" name="id" value={endpoint.id} />
                  <button
                    type="submit"
                    className="rounded-full border border-cinnabar/30 px-3 py-1.5 text-xs font-medium text-cinnabar hover:bg-cinnabar/10"
                  >
                    删除
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}

      <section className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-5">
        <h2 className="font-serif-cn text-lg font-bold">最近投递记录</h2>
        {deliveries.length === 0 ? (
          <p className="mt-3 text-sm text-ink/55">暂无投递记录。</p>
        ) : (
          <ul className="mt-3 space-y-1.5 text-xs">
            {deliveries.map(({ delivery, url }) => (
              <li
                key={delivery.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-paper/70 px-3 py-1.5"
              >
                <span className="min-w-0 break-all text-ink/70">
                  <span
                    className={`mr-2 rounded-full px-1.5 py-0.5 font-medium ${
                      delivery.status === "success"
                        ? "bg-bamboo/15 text-bamboo"
                        : "bg-cinnabar/15 text-cinnabar"
                    }`}
                  >
                    {delivery.status === "success" ? "成功" : "失败"}
                  </span>
                  {delivery.event} → {url ?? "已删除的地址"}
                  {delivery.statusCode ? `（HTTP ${delivery.statusCode}）` : ""}
                  {delivery.error ? ` · ${delivery.error}` : ""}
                </span>
                <span className="shrink-0 text-ink/45">
                  {delivery.createdAt.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
