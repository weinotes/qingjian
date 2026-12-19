/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { asc, count, election, electionCandidate, electionVote, eq, sql } from "@qingjian/core";

import { addCandidateAction, deleteCandidateAction } from "@/lib/elections/actions";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "候选人 / 结果 · 青简管理后台" };

const statusLabels: Record<string, string> = {
  draft: "草稿",
  voting: "投票中",
  closed: "已结束",
};

export default async function AdminElectionDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin("members.review");
  const { id } = await params;
  const { ok, error } = await searchParams;
  const db = getDb();

  const electionRows = await db.select().from(election).where(eq(election.id, id));
  const round = electionRows[0];
  if (!round) notFound();

  const candidates = await db
    .select()
    .from(electionCandidate)
    .where(eq(electionCandidate.electionId, round.id))
    .orderBy(asc(electionCandidate.sortOrder), asc(electionCandidate.name));

  const voteRows = await db
    .select({ candidateId: electionVote.candidateId, value: count() })
    .from(electionVote)
    .where(eq(electionVote.electionId, round.id))
    .groupBy(electionVote.candidateId);
  const votesByCandidate = new Map(voteRows.map((row) => [row.candidateId, row.value]));
  const voterRows = await db
    .select({ value: sql<number>`count(distinct ${electionVote.userId})`.mapWith(Number) })
    .from(electionVote)
    .where(eq(electionVote.electionId, round.id));
  const totalVoters = voterRows[0]?.value ?? 0;
  const totalVotes = voteRows.reduce((sum, row) => sum + row.value, 0);

  return (
    <div>
      <p className="text-sm">
        <Link className="text-bamboo hover:underline" href="/admin/elections">
          ← 返回换届选举
        </Link>
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-cn text-2xl font-bold">{round.title}</h1>
          <p className="mt-1 text-sm text-ink/60">
            {statusLabels[round.status] ?? round.status} · 每人最多选 {round.maxChoices} 人 · 已投票 {totalVoters} 人 · 有效票 {totalVotes} 张
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/admin/elections/${round.id}/edit`}
            className="inline-flex h-10 items-center rounded-full border border-ink/15 px-4 text-sm font-medium text-ink/80 hover:bg-ink/5"
          >
            编辑选举设置
          </Link>
          {round.status !== "draft" ? (
            <Link
              href={`/elections/${round.slug}`}
              className="inline-flex h-10 items-center rounded-full border border-ink/15 px-4 text-sm font-medium text-ink/80 hover:bg-ink/5"
            >
              查看公开页
            </Link>
          ) : null}
        </div>
      </div>

      {ok === "candidate_added" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">候选人已添加。</p>
      ) : null}
      {error === "candidate_invalid" ? (
        <p className="mt-4 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
          候选人信息不完整或格式不正确，请检查后重试。
        </p>
      ) : null}

      <section className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-5">
        <h2 className="font-serif-cn text-lg font-bold">候选人（{candidates.length}）</h2>
        <form action={addCandidateAction} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input type="hidden" name="electionId" value={round.id} />
          <label className="text-xs text-ink/55">
            姓名（必填）
            <input
              name="name"
              required
              maxLength={100}
              placeholder="候选人姓名"
              className="mt-1 h-10 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm text-ink outline-none focus:border-bamboo"
            />
          </label>
          <label className="text-xs text-ink/55">
            竞选职位（可选）
            <input
              name="position"
              maxLength={100}
              placeholder="例如：会长 / 理事"
              className="mt-1 h-10 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm text-ink outline-none focus:border-bamboo"
            />
          </label>
          <label className="text-xs text-ink/55 lg:col-span-1">
            排序
            <input
              name="sortOrder"
              type="number"
              min={0}
              max={9999}
              defaultValue={0}
              className="mt-1 h-10 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm text-ink outline-none focus:border-bamboo"
            />
          </label>
          <label className="text-xs text-ink/55 sm:col-span-2 lg:col-span-3">
            简介（可选）
            <input
              name="bio"
              maxLength={1000}
              placeholder="工作单位、职务与主要经历"
              className="mt-1 h-10 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm text-ink outline-none focus:border-bamboo"
            />
          </label>
          <div className="flex items-end sm:col-span-2 lg:col-span-1">
            <button
              type="submit"
              className="h-10 rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
            >
              添加候选人
            </button>
          </div>
        </form>

        {candidates.length === 0 ? (
          <p className="mt-4 text-sm text-ink/55">尚未添加候选人。</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {candidates.map((candidate, index) => (
              <li
                key={candidate.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink/10 bg-paper/60 px-3 py-2 text-sm"
              >
                <span className="min-w-0">
                  <span className="text-xs text-ink/45">#{index + 1}</span>{" "}
                  <span className="font-semibold">{candidate.name}</span>
                  {candidate.position ? ` · ${candidate.position}` : ""}
                  {candidate.bio ? <span className="ml-2 text-xs text-ink/55">{candidate.bio}</span> : null}
                </span>
                <form action={deleteCandidateAction}>
                  <input type="hidden" name="candidateId" value={candidate.id} />
                  <input type="hidden" name="electionId" value={round.id} />
                  <button
                    type="submit"
                    className="rounded-full border border-cinnabar/30 px-3 py-1 text-xs font-medium text-cinnabar hover:bg-cinnabar/10"
                  >
                    删除
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-4 rounded-2xl border border-ink/10 bg-white/60 p-5">
        <h2 className="font-serif-cn text-lg font-bold">当前得票统计</h2>
        <p className="mt-1 text-xs text-ink/55">
          仅统计汇总票数，不展示具体投票人。共 {totalVoters} 人投票、{totalVotes} 张有效票。
        </p>
        {candidates.length === 0 ? (
          <p className="mt-3 text-sm text-ink/55">暂无候选人。</p>
        ) : (
          <ul className="mt-4 space-y-2 text-sm">
            {[...candidates]
              .sort((a, b) => (votesByCandidate.get(b.id) ?? 0) - (votesByCandidate.get(a.id) ?? 0))
              .map((candidate) => {
                const votes = votesByCandidate.get(candidate.id) ?? 0;
                const percent = totalVoters > 0 ? Math.round((votes / totalVoters) * 100) : 0;
                return (
                  <li key={candidate.id}>
                    <div className="flex items-center justify-between text-xs text-ink/70">
                      <span>
                        <span className="font-medium text-ink">{candidate.name}</span>
                        {candidate.position ? `（${candidate.position}）` : ""}
                      </span>
                      <span>
                        {votes} 票 · {percent}%
                      </span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-ink/10">
                      <div className="h-full rounded-full bg-bamboo" style={{ width: `${percent}%` }} />
                    </div>
                  </li>
                );
              })}
          </ul>
        )}
      </section>
    </div>
  );
}
