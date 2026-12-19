/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

import {
  count,
  desc,
  election,
  electionCandidate,
  electionVote,
  eq,
  inArray,
  sql,
} from "@qingjian/core";

import { deleteElectionAction } from "@/lib/elections/actions";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "换届选举 · 青简管理后台" };

const statusLabels: Record<string, string> = {
  draft: "草稿",
  voting: "投票中",
  closed: "已结束",
};

export default async function AdminElectionsPage() {
  await requireAdmin("members.review");
  const db = getDb();
  const rows = await db
    .select({
      election,
      candidateCount: count(electionCandidate.id),
    })
    .from(election)
    .leftJoin(electionCandidate, eq(electionCandidate.electionId, election.id))
    .groupBy(election.id)
    .orderBy(desc(election.createdAt));

  const ids = rows.map((row) => row.election.id);
  const voterRows = ids.length
    ? await db
        .select({
          electionId: electionVote.electionId,
          voters: sql<number>`count(distinct ${electionVote.userId})`.mapWith(Number),
        })
        .from(electionVote)
        .where(inArray(electionVote.electionId, ids))
        .groupBy(electionVote.electionId)
    : [];
  const votersByElection = new Map(voterRows.map((row) => [row.electionId, row.voters]));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-cn text-2xl font-bold">换届选举</h1>
          <p className="mt-1 text-sm text-ink/60">
            发布换届或理事会选举：有效会员在投票期内在线投票，可修改选票；结束后由秘书处决定是否公开得票结果。
          </p>
        </div>
        <Link
          href="/admin/elections/new"
          className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
        >
          新建选举
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-ink/20 bg-white/40 p-10 text-center text-sm text-ink/60">
          还没有选举。点击「新建选举」创建换届或专项选举。
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {rows.map(({ election: item, candidateCount }) => (
            <li key={item.id} className="rounded-2xl border border-ink/10 bg-white/60 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif-cn text-lg font-bold">{item.title}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        item.status === "voting"
                          ? "bg-bamboo/15 text-bamboo"
                          : "bg-ink/10 text-ink/55"
                      }`}
                    >
                      {statusLabels[item.status] ?? item.status}
                    </span>
                    <span className="rounded-full bg-ink/5 px-2 py-0.5 text-xs text-ink/55">
                      候选人 {candidateCount} · 已投票 {votersByElection.get(item.id) ?? 0} 人
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink/55">
                    /elections/{item.slug} · 每人最多选 {item.maxChoices} 人
                    {item.resultsPublished ? " · 结果已公开" : ""}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Link
                    href={`/admin/elections/${item.id}`}
                    className="rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-paper hover:bg-ink/90"
                  >
                    候选人 / 结果
                  </Link>
                  <Link
                    href={`/admin/elections/${item.id}/edit`}
                    className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-medium text-ink/80 hover:bg-ink/5"
                  >
                    编辑
                  </Link>
                  {item.status !== "draft" ? (
                    <Link
                      href={`/elections/${item.slug}`}
                      className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-medium text-ink/80 hover:bg-ink/5"
                    >
                      公开页
                    </Link>
                  ) : null}
                  <form action={deleteElectionAction}>
                    <input type="hidden" name="id" value={item.id} />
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
