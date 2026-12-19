/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

import { callForPapers, count, desc, eq, paperSubmission } from "@qingjian/core";

import { deleteCallAction } from "@/lib/papers/actions";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "征文评审 · 青简管理后台" };

const statusLabels: Record<string, string> = {
  draft: "草稿",
  open: "征稿中",
  closed: "已截止",
};

function formatDate(value: Date | null): string {
  if (!value) return "";
  return value.toLocaleDateString("zh-CN", { timeZone: "Asia/Shanghai" });
}

export default async function AdminPapersPage() {
  await requireAdmin("content.manage");
  const rows = await getDb()
    .select({
      call: callForPapers,
      submissionCount: count(paperSubmission.id),
    })
    .from(callForPapers)
    .leftJoin(paperSubmission, eq(paperSubmission.callId, callForPapers.id))
    .groupBy(callForPapers.id)
    .orderBy(desc(callForPapers.createdAt));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-cn text-2xl font-bold">征文评审</h1>
          <p className="mt-1 text-sm text-ink/60">
            发布征文启事，会员在征稿期内在线投稿，秘书处评审后结果自动通知作者。
          </p>
        </div>
        <Link
          href="/admin/papers/new"
          className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
        >
          新建征文
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-ink/20 bg-white/40 p-10 text-center text-sm text-ink/60">
          还没有征文启事。点击「新建征文」发布第一条征稿通知。
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {rows.map(({ call, submissionCount }) => (
            <li key={call.id} className="rounded-2xl border border-ink/10 bg-white/60 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif-cn text-lg font-bold">{call.title}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        call.status === "open"
                          ? "bg-bamboo/15 text-bamboo"
                          : "bg-ink/10 text-ink/55"
                      }`}
                    >
                      {statusLabels[call.status] ?? call.status}
                    </span>
                    <span className="rounded-full bg-ink/5 px-2 py-0.5 text-xs text-ink/55">
                      投稿 {submissionCount} 篇
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink/55">
                    /papers/{call.slug}
                    {call.closesAt ? ` · 截止 ${formatDate(call.closesAt)}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Link
                    href={`/admin/papers/${call.id}/submissions`}
                    className="rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-paper hover:bg-ink/90"
                  >
                    查看投稿
                  </Link>
                  <Link
                    href={`/admin/papers/${call.id}/edit`}
                    className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-medium text-ink/80 hover:bg-ink/5"
                  >
                    编辑
                  </Link>
                  {call.status !== "draft" ? (
                    <Link
                      href={`/papers/${call.slug}`}
                      className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-medium text-ink/80 hover:bg-ink/5"
                    >
                      公开页
                    </Link>
                  ) : null}
                  <form action={deleteCallAction}>
                    <input type="hidden" name="id" value={call.id} />
                    <button
                      type="submit"
                      className="rounded-full border border-cinnabar/30 px-3 py-1.5 text-xs font-medium text-cinnabar hover:bg-cinnabar/10"
                    >
                      删除
                    </button>
                  </form>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
