/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

import { asc, desc, election, inArray } from "@qingjian/core";

import { PortalFooter, PortalHeader } from "@/components/portal-chrome";
import { getDb } from "@/lib/db";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { getSiteConfig } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteConfig();
  return buildPageMetadata({
    site,
    title: `换届选举 · ${site.name}`,
    description: `${site.name}的理事会与负责人换届选举公告与在线投票。`,
    path: "/elections",
  });
}

const statusLabels: Record<string, string> = {
  voting: "投票中",
  closed: "已结束",
};

function formatDate(value: Date | null): string {
  if (!value) return "";
  return value.toLocaleDateString("zh-CN", { timeZone: "Asia/Shanghai" });
}

export default async function ElectionsPage() {
  const rows = await getDb()
    .select({
      id: election.id,
      slug: election.slug,
      title: election.title,
      description: election.description,
      status: election.status,
      opensAt: election.opensAt,
      closesAt: election.closesAt,
      maxChoices: election.maxChoices,
    })
    .from(election)
    .where(inArray(election.status, ["voting", "closed"]))
    .orderBy(asc(election.status), desc(election.closesAt));

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <PortalHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-8">
        <h1 className="font-serif-cn text-3xl font-bold">换届选举</h1>
        <p className="mt-2 text-sm text-ink/60">
          有效会员在投票期内登录后可在线投票，提交后可在截止前重新提交修改；结果是否公开由秘书处决定。
        </p>

        {rows.length === 0 ? (
          <p className="mt-10 rounded-2xl border border-dashed border-ink/20 p-10 text-center text-sm text-ink/60">
            暂无进行中的选举。
          </p>
        ) : (
          <ul className="mt-8 space-y-4">
            {rows.map((row) => (
              <li key={row.id} className="rounded-2xl border border-ink/10 bg-white/60 p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      row.status === "voting" ? "bg-bamboo/15 text-bamboo" : "bg-ink/10 text-ink/55"
                    }`}
                  >
                    {statusLabels[row.status] ?? row.status}
                  </span>
                  {row.closesAt ? (
                    <span className="text-xs text-ink/50">截止 {formatDate(row.closesAt)}</span>
                  ) : null}
                  <span className="text-xs text-ink/50">每人最多选 {row.maxChoices} 人</span>
                </div>
                <h2 className="mt-2 font-serif-cn text-xl font-bold">
                  <Link className="hover:text-bamboo" href={`/elections/${row.slug}`}>
                    {row.title}
                  </Link>
                </h2>
                <Link
                  className="mt-3 inline-flex h-9 items-center rounded-full border border-ink/15 px-4 text-xs font-medium text-ink/80 hover:bg-ink/5"
                  href={`/elections/${row.slug}`}
                >
                  进入选举 →
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
      <PortalFooter />
    </div>
  );
}
