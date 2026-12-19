/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  asc,
  callForPapers,
  desc,
  eq,
  inArray,
  media,
  paperReview,
  paperSubmission,
  user,
} from "@qingjian/core";

import { reviewSubmissionAction } from "@/lib/papers/actions";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "投稿评审 · 青简管理后台" };

const statusLabels: Record<string, string> = {
  submitted: "待评审",
  revision: "需修改",
  accepted: "已录用",
  rejected: "未录用",
};

const recommendationLabels: Record<string, string> = {
  accept: "录用",
  revise: "修改后再投",
  reject: "不录用",
};

export default async function CallSubmissionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string }>;
}) {
  await requireAdmin("content.manage");
  const { id } = await params;
  const { ok } = await searchParams;
  const db = getDb();

  const callRows = await db.select().from(callForPapers).where(eq(callForPapers.id, id));
  const call = callRows[0];
  if (!call) notFound();

  const rows = await db
    .select({
      submission: paperSubmission,
      authorName: user.name,
      authorEmail: user.email,
      attachmentKey: media.storageKey,
    })
    .from(paperSubmission)
    .leftJoin(user, eq(paperSubmission.userId, user.id))
    .leftJoin(media, eq(paperSubmission.attachmentMediaId, media.id))
    .where(eq(paperSubmission.callId, call.id))
    .orderBy(desc(paperSubmission.createdAt));

  const submissionIds = rows.map((row) => row.submission.id);
  const reviewRows = submissionIds.length
    ? await db
        .select({
          review: paperReview,
          reviewerName: user.name,
        })
        .from(paperReview)
        .leftJoin(user, eq(paperReview.reviewerId, user.id))
        .where(inArray(paperReview.submissionId, submissionIds))
        .orderBy(asc(paperReview.createdAt))
    : [];
  const reviewsBySubmission = new Map<string, typeof reviewRows>();
  for (const row of reviewRows) {
    const list = reviewsBySubmission.get(row.review.submissionId) ?? [];
    list.push(row);
    reviewsBySubmission.set(row.review.submissionId, list);
  }

  return (
    <div>
      <p className="text-sm">
        <Link className="text-bamboo hover:underline" href="/admin/papers">
          ← 返回征文评审
        </Link>
      </p>
      <h1 className="mt-3 font-serif-cn text-2xl font-bold">投稿评审 · {call.title}</h1>
      <p className="mt-1 text-sm text-ink/60">
        共 {rows.length} 篇投稿。提交评审意见后会更新稿件状态并通知作者；需要作者修改时请选择「修改后再投」。
      </p>

      {ok === "reviewed" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">
          评审结果已保存，并已通知作者。
        </p>
      ) : null}

      {rows.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-ink/20 bg-white/40 p-10 text-center text-sm text-ink/60">
          暂无投稿。
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {rows.map(({ submission, authorName, authorEmail, attachmentKey }) => {
            const reviews = reviewsBySubmission.get(submission.id) ?? [];
            return (
              <li key={submission.id} className="rounded-2xl border border-ink/10 bg-white/60 p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-serif-cn text-lg font-bold">{submission.title}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      submission.status === "accepted"
                        ? "bg-bamboo/15 text-bamboo"
                        : submission.status === "rejected"
                          ? "bg-cinnabar/15 text-cinnabar"
                          : submission.status === "revision"
                            ? "bg-ink/10 text-ink/70"
                            : "bg-ink/5 text-ink/60"
                    }`}
                  >
                    {statusLabels[submission.status] ?? submission.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink/55">
                  作者：{authorName ?? "—"}
                  {authorEmail ? ` · ${authorEmail}` : ""} · 提交于{" "}
                  {submission.createdAt.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}
                </p>
                <div className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap rounded-xl bg-paper/70 px-4 py-3 text-sm leading-relaxed text-ink/80">
                  {submission.content}
                </div>
                {attachmentKey ? (
                  <p className="mt-2 text-xs">
                    <a
                      className="text-bamboo underline"
                      href={`/uploads/${attachmentKey}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      查看附件
                    </a>
                  </p>
                ) : null}

                {reviews.length > 0 ? (
                  <ul className="mt-3 space-y-1.5 text-xs text-ink/65">
                    {reviews.map(({ review, reviewerName }) => (
                      <li key={review.id} className="rounded-lg bg-ink/5 px-3 py-2">
                        历史评审（{recommendationLabels[review.recommendation] ?? review.recommendation}
                        {reviewerName ? ` · ${reviewerName}` : ""} ·{" "}
                        {review.createdAt.toLocaleDateString("zh-CN", { timeZone: "Asia/Shanghai" })}）：
                        {review.comment ?? "无意见"}
                      </li>
                    ))}
                  </ul>
                ) : null}

                <form
                  action={reviewSubmissionAction}
                  className="mt-4 grid gap-2 rounded-xl border border-ink/10 bg-white p-3 sm:grid-cols-3"
                >
                  <input type="hidden" name="submissionId" value={submission.id} />
                  <select
                    name="recommendation"
                    defaultValue="revise"
                    aria-label="评审结论"
                    className="h-10 rounded-xl border border-ink/15 bg-white px-3 text-sm outline-none focus:border-bamboo"
                  >
                    <option value="accept">录用</option>
                    <option value="revise">修改后再投</option>
                    <option value="reject">不录用</option>
                  </select>
                  <input
                    name="comment"
                    maxLength={2000}
                    placeholder="评审意见（将发送给作者）"
                    className="h-10 rounded-xl border border-ink/15 bg-white px-3 text-sm outline-none focus:border-bamboo sm:col-span-2"
                  />
                  <div className="sm:col-span-3">
                    <button
                      type="submit"
                      className="h-9 rounded-full bg-ink px-4 text-xs font-semibold text-paper hover:bg-ink/90"
                    >
                      提交评审意见
                    </button>
                  </div>
                </form>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
