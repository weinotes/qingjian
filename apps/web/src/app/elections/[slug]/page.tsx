/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  and,
  asc,
  count,
  election,
  electionCandidate,
  electionVote,
  eq,
  isElectionVotingOpen,
  isEligibleVoter,
  member,
  renderMarkdown,
  sql,
} from "@qingjian/core";

import { ElectionBallotForm } from "@/components/elections/ballot-form";
import { PortalFooter, PortalHeader } from "@/components/portal-chrome";
import { JsonLd } from "@/components/seo/json-ld";
import { getDb } from "@/lib/db";
import { breadcrumbJsonLd, webPageJsonLd } from "@/lib/seo/json-ld";
import { absoluteUrl, buildPageMetadata, siteBaseUrl } from "@/lib/seo/metadata";
import { getSessionUser } from "@/lib/session";
import { getSiteConfig } from "@/lib/site";

export const dynamic = "force-dynamic";

function todayShanghai(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
}

function formatDateTime(value: Date | null): string {
  if (!value) return "";
  return value.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false });
}

const statusLabels: Record<string, string> = {
  voting: "投票中",
  closed: "已结束",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [rows, site] = await Promise.all([
    getDb().select().from(election).where(eq(election.slug, slug)),
    getSiteConfig(),
  ]);
  const round = rows[0];
  if (!round || round.status === "draft") return { title: `换届选举 · ${site.name}` };
  return buildPageMetadata({
    site,
    title: `${round.title} · 换届选举 · ${site.name}`,
    description: round.description ? round.description.slice(0, 160) : `${site.name}换届选举：${round.title}`,
    path: `/elections/${round.slug}`,
  });
}

export default async function ElectionDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ voted?: string }>;
}) {
  const { slug } = await params;
  const { voted } = await searchParams;
  const db = getDb();
  const [rows, site] = await Promise.all([
    db.select().from(election).where(eq(election.slug, slug)),
    getSiteConfig(),
  ]);
  const round = rows[0];
  if (!round || round.status === "draft") notFound();
  const base = siteBaseUrl();
  const roundUrl = absoluteUrl(`/elections/${round.slug}`, base);
  const jsonLd = [
    webPageJsonLd({
      name: round.title,
      description: round.description ? round.description.slice(0, 200) : null,
      url: roundUrl,
      siteName: site.name,
      siteUrl: base,
    }),
    breadcrumbJsonLd([
      { name: "首页", url: `${base}/` },
      { name: "换届选举", url: `${base}/elections` },
      { name: round.title, url: roundUrl },
    ]),
  ];

  const candidates = await db
    .select()
    .from(electionCandidate)
    .where(eq(electionCandidate.electionId, round.id))
    .orderBy(asc(electionCandidate.sortOrder), asc(electionCandidate.name));

  const user = await getSessionUser();
  let eligible = false;
  let myVoteIds: string[] = [];
  if (user) {
    const memberRows = await db
      .select({ status: member.status, validUntil: member.validUntil })
      .from(member)
      .where(eq(member.userId, user.id));
    eligible = isEligibleVoter(memberRows[0], todayShanghai());
    const voteRows = await db
      .select({ candidateId: electionVote.candidateId })
      .from(electionVote)
      .where(and(eq(electionVote.electionId, round.id), eq(electionVote.userId, user.id)));
    myVoteIds = voteRows.map((row) => row.candidateId);
  }

  const open = isElectionVotingOpen(round);
  const resultsVisible = round.status === "closed" && round.resultsPublished;
  let votesByCandidate = new Map<string, number>();
  let totalVoters = 0;
  if (resultsVisible || round.status === "closed") {
    const voteRows = await db
      .select({ candidateId: electionVote.candidateId, value: count() })
      .from(electionVote)
      .where(eq(electionVote.electionId, round.id))
      .groupBy(electionVote.candidateId);
    votesByCandidate = new Map(voteRows.map((row) => [row.candidateId, row.value]));
    const voterRows = await db
      .select({ value: sql<number>`count(distinct ${electionVote.userId})`.mapWith(Number) })
      .from(electionVote)
      .where(eq(electionVote.electionId, round.id));
    totalVoters = voterRows[0]?.value ?? 0;
  }

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <PortalHeader />
      <JsonLd data={jsonLd} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-10 sm:px-8">
        <p className="text-sm">
          <Link className="text-bamboo hover:underline" href="/elections">
            ← 返回换届选举
          </Link>
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
              open ? "bg-bamboo/15 text-bamboo" : "bg-ink/10 text-ink/55"
            }`}
          >
            {open ? "投票中" : (statusLabels[round.status] ?? round.status)}
          </span>
          <span className="text-xs text-ink/50">每人最多选 {round.maxChoices} 人</span>
          {round.opensAt ? (
            <span className="text-xs text-ink/50">开始 {formatDateTime(round.opensAt)}</span>
          ) : null}
          {round.closesAt ? (
            <span className="text-xs text-ink/50">截止 {formatDateTime(round.closesAt)}</span>
          ) : null}
        </div>
        <h1 className="mt-2 font-serif-cn text-3xl font-bold">{round.title}</h1>
        {round.description ? (
          <article
            className="rich-text mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6"
            dangerouslySetInnerHTML={{ __html: renderMarkdown(round.description) }}
          />
        ) : null}

        <section className="mt-8 rounded-2xl border border-ink/10 bg-white/60 p-6">
          <h2 className="font-serif-cn text-lg font-bold">投票</h2>
          {voted === "1" ? (
            <p className="mt-3 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">
              选票已提交。投票截止前可重新提交以覆盖原选票。
            </p>
          ) : null}

          {open ? (
            candidates.length === 0 ? (
              <p className="mt-3 text-sm text-ink/65">候选人名单尚未公布。</p>
            ) : !user ? (
              <div className="mt-3 text-sm text-ink/70">
                <p>请先登录有效会员账号后投票。</p>
                <Link
                  href="/login"
                  className="mt-3 inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
                >
                  登录后投票
                </Link>
                <p className="mt-2 text-xs text-ink/50">
                  还没有账号？
                  <Link className="ml-1 text-bamboo hover:underline" href="/register">
                    注册会员账号
                  </Link>
                </p>
              </div>
            ) : !eligible ? (
              <div className="mt-3 text-sm text-ink/70">
                <p>只有有效会员可以参与投票。请先完成入会申请或续费。</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    href="/member/orders"
                    className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
                  >
                    前往续费
                  </Link>
                  <Link
                    href="/member/apply"
                    className="inline-flex h-10 items-center rounded-full border border-ink/15 px-5 text-sm font-medium text-ink/80 hover:bg-ink/5"
                  >
                    申请入会
                  </Link>
                </div>
              </div>
            ) : (
              <div className="mt-4">
                {myVoteIds.length > 0 ? (
                  <p className="mb-3 rounded-xl bg-paper/70 px-4 py-2 text-xs text-ink/65">
                    您已提交选票，可在截止前修改后重新提交。
                  </p>
                ) : null}
                <ElectionBallotForm
                  electionId={round.id}
                  maxChoices={round.maxChoices}
                  candidates={candidates.map((item) => ({
                    id: item.id,
                    name: item.name,
                    position: item.position,
                    bio: item.bio,
                  }))}
                  initialSelected={myVoteIds}
                />
              </div>
            )
          ) : round.status === "voting" ? (
            <p className="mt-3 text-sm text-ink/65">当前不在投票时间内，请留意投票起止时间。</p>
          ) : resultsVisible ? (
            <div className="mt-4">
              <p className="text-xs text-ink/55">共 {totalVoters} 位会员参与投票。得票统计如下：</p>
              <ul className="mt-4 space-y-3 text-sm">
                {[...candidates]
                  .sort((a, b) => (votesByCandidate.get(b.id) ?? 0) - (votesByCandidate.get(a.id) ?? 0))
                  .map((candidate) => {
                    const votes = votesByCandidate.get(candidate.id) ?? 0;
                    const percent =
                      totalVoters > 0 ? Math.round((votes / totalVoters) * 100) : 0;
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
                          <div
                            className="h-full rounded-full bg-bamboo"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
              </ul>
            </div>
          ) : (
            <p className="mt-3 text-sm text-ink/65">投票已结束，结果待秘书处公布。</p>
          )}
        </section>
      </main>
      <PortalFooter />
    </div>
  );
}
