/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq, member, memberWork, media } from "@qingjian/core";

import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { WorkSubmitForm } from "@/components/member/work-submit-form";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { deleteOwnWorkAction } from "@/lib/works/actions";
import { WORK_STATUS_LABELS, WORK_TYPE_LABELS } from "@/lib/works/labels";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "我的作品 · 青简会员中心" };

export default async function MemberWorksPage({
  searchParams,
}: {
  searchParams: Promise<{ submitted?: string; deleted?: string; error?: string }>;
}) {
  const user = await requireUser("/member/works");
  const { submitted, deleted, error } = await searchParams;
  const db = getDb();
  const memberRows = await db
    .select({ id: member.id, name: member.name })
    .from(member)
    .where(eq(member.userId, user.id));
  const record = memberRows[0] ?? null;

  const works = await db
    .select({ work: memberWork, coverKey: media.storageKey })
    .from(memberWork)
    .leftJoin(media, eq(memberWork.coverMediaId, media.id))
    .where(eq(memberWork.userId, user.id))
    .orderBy(desc(memberWork.createdAt));

  return (
    <div className="max-w-3xl">
      <h1 className="font-serif-cn text-2xl font-bold">我的作品</h1>
      <p className="mt-1.5 text-sm text-ink/60">
        发布您的诗词、书法、绘画等作品；提交后由秘书处审核，审核通过后在「会员作品」栏目公开展示。
      </p>

      {submitted === "1" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo" role="status">
          作品已提交，等待秘书处审核。
        </p>
      ) : null}
      {deleted === "1" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo" role="status">
          作品已删除。
        </p>
      ) : null}
      {error === "published" ? (
        <p className="mt-4 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
          已发布的作品不能自行删除，如需下架请联系秘书处。
        </p>
      ) : null}

      {!record ? (
        <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6 text-sm text-ink/70">
          请先提交入会申请并通过审核成为会员后，再发布作品。
          <div className="mt-3">
            <Link
              href="/member/apply"
              className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
            >
              申请入会
            </Link>
          </div>
        </div>
      ) : (
        <>
          <section className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
            <h2 className="font-serif-cn text-lg font-bold">发布新作品</h2>
            <div className="mt-4">
              <WorkSubmitForm />
            </div>
          </section>

          <section className="mt-6">
            <h2 className="font-serif-cn text-lg font-bold">已提交的作品</h2>
            {works.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-ink/20 bg-white/40 p-8 text-center text-sm text-ink/55">
                还没有提交过作品。
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {works.map(({ work, coverKey }) => (
                  <li
                    key={work.id}
                    className="flex flex-col gap-3 rounded-2xl border border-ink/10 bg-white/60 p-4 sm:flex-row"
                  >
                    {coverKey ? (
                      <Link
                        href={`/works/${work.id}`}
                        className="h-24 w-full shrink-0 overflow-hidden rounded-xl border border-ink/10 sm:w-36"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`/uploads/${coverKey}`}
                          alt={work.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </Link>
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-sm bg-bamboo/10 px-1.5 py-0.5 text-[10px] font-medium text-bamboo">
                          {WORK_TYPE_LABELS[work.workType] ?? work.workType}
                        </span>
                        <span className="font-serif-cn text-lg font-bold">{work.title}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            work.status === "published"
                              ? "bg-bamboo/15 text-bamboo"
                              : work.status === "rejected"
                                ? "bg-cinnabar/15 text-cinnabar"
                                : "bg-ink/10 text-ink/60"
                          }`}
                        >
                          {WORK_STATUS_LABELS[work.status] ?? work.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-ink/50">
                        提交于 {work.createdAt.toLocaleString("zh-CN")}
                      </p>
                      {work.reviewNote ? (
                        <p className="mt-1.5 text-xs text-cinnabar">审核意见：{work.reviewNote}</p>
                      ) : null}
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                        {work.status === "published" ? (
                          <Link className="font-medium text-bamboo hover:underline" href={`/works/${work.id}`}>
                            查看公开页面 →
                          </Link>
                        ) : (
                          <form action={deleteOwnWorkAction}>
                            <input type="hidden" name="id" value={work.id} />
                            <ConfirmSubmitButton
                              message={`确认删除作品「${work.title}」？`}
                              className="text-cinnabar hover:underline"
                            >
                              删除
                            </ConfirmSubmitButton>
                          </form>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
