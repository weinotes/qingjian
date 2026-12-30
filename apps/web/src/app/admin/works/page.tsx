/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

import { desc, eq, memberWork, media } from "@qingjian/core";

import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { deleteWorkAction, reviewWorkAction } from "@/lib/admin/work-actions";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { WORK_STATUS_LABELS, WORK_TYPE_LABELS } from "@/lib/works/labels";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "会员作品审核 · 青简管理后台" };

export default async function AdminWorksPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; deleted?: string }>;
}) {
  await requireAdmin("content.manage");
  const { ok, deleted } = await searchParams;
  const db = getDb();
  const [pending, processed] = await Promise.all([
    db
      .select({ work: memberWork, coverKey: media.storageKey })
      .from(memberWork)
      .leftJoin(media, eq(memberWork.coverMediaId, media.id))
      .where(eq(memberWork.status, "pending"))
      .orderBy(memberWork.createdAt),
    db
      .select({ work: memberWork, coverKey: media.storageKey })
      .from(memberWork)
      .leftJoin(media, eq(memberWork.coverMediaId, media.id))
      .where(eq(memberWork.status, "published"))
      .orderBy(desc(memberWork.reviewedAt))
      .limit(20),
  ]);

  return (
    <div className="max-w-4xl">
      <h1 className="font-serif-cn text-2xl font-bold">会员作品</h1>
      <p className="mt-1 text-sm text-ink/60">
        审核会员提交的诗词、书法、绘画等作品；通过后在门户「会员作品」栏目公开展示。
      </p>

      {ok === "reviewed" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo" role="status">
          审核结果已保存。
        </p>
      ) : null}
      {deleted === "1" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo" role="status">
          作品已删除。
        </p>
      ) : null}

      <section className="mt-6">
        <h2 className="font-serif-cn text-lg font-bold">待审核（{pending.length}）</h2>
        {pending.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-ink/20 bg-white/40 p-8 text-center text-sm text-ink/55">
            暂无待审核作品。
          </div>
        ) : (
          <ul className="mt-4 space-y-4">
            {pending.map(({ work, coverKey }) => (
              <li key={work.id} className="rounded-2xl border border-ink/10 bg-white/60 p-5">
                <div className="flex flex-col gap-4 sm:flex-row">
                  {coverKey ? (
                    <a
                      href={`/uploads/${coverKey}`}
                      target="_blank"
                      rel="noreferrer"
                      className="h-32 w-full shrink-0 overflow-hidden rounded-xl border border-ink/10 sm:w-48"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/uploads/${coverKey}`}
                        alt={work.title}
                        className="h-full w-full object-cover"
                      />
                    </a>
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-sm bg-bamboo/10 px-1.5 py-0.5 text-[10px] font-medium text-bamboo">
                        {WORK_TYPE_LABELS[work.workType] ?? work.workType}
                      </span>
                      <span className="font-serif-cn text-lg font-bold">{work.title}</span>
                      <span className="text-xs text-ink/50">
                        作者：{work.authorName ?? "会员"} · {work.createdAt.toLocaleString("zh-CN")}
                      </span>
                    </div>
                    {work.content ? (
                      <p className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-paper/70 p-3 text-xs leading-relaxed text-ink/70">
                        {work.content}
                      </p>
                    ) : null}
                    <div className="mt-3 flex flex-wrap items-start gap-3">
                      <form action={reviewWorkAction}>
                        <input type="hidden" name="id" value={work.id} />
                        <input type="hidden" name="decision" value="approve" />
                        <button
                          type="submit"
                          className="inline-flex h-9 items-center rounded-full bg-ink px-4 text-xs font-semibold text-paper hover:bg-ink/90"
                        >
                          审核通过并发布
                        </button>
                      </form>
                      <form action={reviewWorkAction} className="flex flex-1 flex-wrap items-center gap-2">
                        <input type="hidden" name="id" value={work.id} />
                        <input type="hidden" name="decision" value="reject" />
                        <input
                          name="note"
                          maxLength={500}
                          placeholder="不通过原因（可选，将显示给作者）"
                          className="h-9 min-w-0 flex-1 rounded-full border border-ink/15 bg-white px-3.5 text-xs outline-none focus:border-bamboo"
                        />
                        <button
                          type="submit"
                          className="inline-flex h-9 items-center rounded-full border border-cinnabar/30 px-4 text-xs font-medium text-cinnabar hover:bg-cinnabar/10"
                        >
                          不通过
                        </button>
                      </form>
                      <form action={deleteWorkAction}>
                        <input type="hidden" name="id" value={work.id} />
                        <ConfirmSubmitButton
                          message={`确认删除作品「${work.title}」？`}
                          className="inline-flex h-9 items-center rounded-full border border-ink/15 px-4 text-xs font-medium text-ink/70 hover:bg-ink/5"
                        >
                          删除
                        </ConfirmSubmitButton>
                      </form>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10">
        <h2 className="font-serif-cn text-lg font-bold">已发布（最近 {processed.length} 件）</h2>
        {processed.length === 0 ? (
          <p className="mt-3 text-sm text-ink/55">暂无已发布作品。</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {processed.map(({ work }) => (
              <li
                key={work.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink/10 bg-white/50 px-4 py-2.5 text-sm"
              >
                <span className="min-w-0">
                  <span className="rounded-sm bg-bamboo/10 px-1.5 py-0.5 text-[10px] font-medium text-bamboo">
                    {WORK_TYPE_LABELS[work.workType] ?? work.workType}
                  </span>{" "}
                  <span className="font-medium">{work.title}</span>
                  <span className="ml-2 text-xs text-ink/50">
                    {work.authorName ?? "会员"} · {WORK_STATUS_LABELS[work.status] ?? work.status}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <Link className="text-xs text-bamboo hover:underline" href={`/works/${work.id}`} target="_blank">
                    查看
                  </Link>
                  <form action={deleteWorkAction}>
                    <input type="hidden" name="id" value={work.id} />
                    <ConfirmSubmitButton
                      message={`确认删除已发布作品「${work.title}」？`}
                      className="text-xs text-cinnabar hover:underline"
                    >
                      删除
                    </ConfirmSubmitButton>
                  </form>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
