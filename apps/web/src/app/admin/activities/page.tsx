/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

import { desc } from "@qingjian/core";

import { deleteActivityAction } from "@/lib/admin/activity-actions";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { activity } from "@qingjian/core";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "活动管理 · 青简管理后台" };

const statusLabels: Record<string, string> = {
  draft: "草稿",
  published: "已发布",
  registration_closed: "报名截止",
  finished: "已结束",
  cancelled: "已取消",
};

export default async function AdminActivitiesPage() {
  await requireAdmin("activities.manage");
  const rows = await getDb().select().from(activity).orderBy(desc(activity.createdAt));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-cn text-2xl font-bold">活动管理</h1>
          <p className="mt-1 text-sm text-ink/60">共 {rows.length} 场活动，发布后可开放报名。</p>
        </div>
        <Link
          href="/admin/activities/new"
          className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
        >
          新建活动
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-ink/20 bg-white/40 p-10 text-center text-sm text-ink/60">
          还没有活动。点击「新建活动」发布第一场学术会议或年会。
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex flex-col gap-3 rounded-2xl border border-ink/10 bg-white/60 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-serif-cn text-lg font-bold">{row.title}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      row.status === "published"
                        ? "bg-bamboo/15 text-bamboo"
                        : row.status === "draft"
                          ? "bg-ink/10 text-ink/60"
                          : "bg-ink/5 text-ink/55"
                    }`}
                  >
                    {statusLabels[row.status] ?? row.status}
                  </span>
                  {row.memberOnly ? (
                    <span className="rounded-full bg-ink/5 px-2 py-0.5 text-xs text-ink/55">
                      仅会员
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-ink/55">
                  /activities/{row.slug}
                  {row.startAt
                    ? ` · ${row.startAt.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}`
                    : ""}
                  {row.capacity ? ` · 限额 ${row.capacity} 人` : " · 不限名额"}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {row.status !== "draft" ? (
                  <Link
                    href={`/activities/${row.slug}`}
                    target="_blank"
                    className="rounded-full border border-ink/15 px-3 py-1.5 text-xs text-ink/75 hover:bg-ink/5"
                  >
                    查看
                  </Link>
                ) : null}
                <Link
                  href={`/admin/activities/${row.id}/registrations`}
                  className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-medium text-ink/80 hover:bg-ink/5"
                >
                  报名名单
                </Link>
                <Link
                  href={`/admin/activities/${row.id}/edit`}
                  className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-medium text-ink/80 hover:bg-ink/5"
                >
                  编辑
                </Link>
                <form action={deleteActivityAction}>
                  <input type="hidden" name="id" value={row.id} />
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
    </div>
  );
}
