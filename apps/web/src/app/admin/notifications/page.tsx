/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";

import { NOTIFICATION_TYPES, notificationTemplate } from "@qingjian/core";

import { saveNotificationTemplateAction } from "@/lib/admin/notification-actions";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "通知模板 · 青简管理后台" };

const typeLabels: Record<string, string> = {
  "membership.approved": "入会申请通过",
  "membership.rejected": "入会申请驳回",
  "order.paid": "订单确认收款（含在线支付）",
  "renewal.reminder": "续费提醒（后台定时任务发送）",
  "activity.registration": "活动报名 / 候补 / 递补",
  system: "系统通知（如征文评审结果）",
};

export default async function AdminNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin("notifications.send");
  const { ok, error } = await searchParams;
  const rows = await getDb().select().from(notificationTemplate);
  const byType = new Map(rows.map((row) => [row.type, row]));

  return (
    <div>
      <h1 className="font-serif-cn text-2xl font-bold">通知模板</h1>
      <p className="mt-1 text-sm text-ink/60">
        可选覆盖站内通知与邮件的标题和正文。模板中可使用占位符：<code className="rounded bg-ink/5 px-1">{"{title}"}</code> 代表系统生成的标题，<code className="rounded bg-ink/5 px-1">{"{body}"}</code> 代表系统生成的正文。留空保存即恢复系统默认文案。
      </p>

      {ok === "saved" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">通知模板已保存。</p>
      ) : null}
      {error === "length" ? (
        <p className="mt-4 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
          标题模板不能超过 200 字，正文模板不能超过 2000 字。
        </p>
      ) : null}

      <ul className="mt-6 space-y-4">
        {NOTIFICATION_TYPES.map((type) => {
          const current = byType.get(type);
          return (
            <li key={type} className="rounded-2xl border border-ink/10 bg-white/60 p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-serif-cn text-lg font-bold">{typeLabels[type] ?? type}</span>
                <code className="rounded bg-ink/5 px-1.5 py-0.5 text-xs text-ink/55">{type}</code>
                {current ? (
                  <span className="rounded-full bg-bamboo/15 px-2 py-0.5 text-xs font-medium text-bamboo">已自定义</span>
                ) : null}
              </div>
              <form action={saveNotificationTemplateAction} className="mt-3 space-y-3">
                <input type="hidden" name="type" value={type} />
                <label className="block text-xs text-ink/55">
                  标题模板（留空沿用系统标题）
                  <input
                    name="titleTemplate"
                    maxLength={200}
                    defaultValue={current?.titleTemplate ?? ""}
                    placeholder="例如：【四川省毛泽东诗词研究会】{title}"
                    className="mt-1 h-10 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm text-ink outline-none focus:border-bamboo"
                  />
                </label>
                <label className="block text-xs text-ink/55">
                  正文模板（留空沿用系统正文）
                  <textarea
                    name="bodyTemplate"
                    rows={2}
                    maxLength={2000}
                    defaultValue={current?.bodyTemplate ?? ""}
                    placeholder="例如：{body}\n\n如有疑问请联系秘书处。"
                    className="mt-1 w-full rounded-xl border border-ink/15 bg-white px-3 py-2 text-sm text-ink outline-none focus:border-bamboo"
                  />
                </label>
                <button
                  type="submit"
                  className="inline-flex h-9 items-center rounded-full bg-ink px-4 text-xs font-semibold text-paper hover:bg-ink/90"
                >
                  保存模板
                </button>
              </form>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
