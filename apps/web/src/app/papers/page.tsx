/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

import { asc, callForPapers, desc, ne } from "@qingjian/core";

import { PortalFooter, PortalHeader } from "@/components/portal-chrome";
import { getDb } from "@/lib/db";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { getSiteConfig } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteConfig();
  return buildPageMetadata({
    site,
    title: `征文投稿 · ${site.name}`,
    description: `${site.name}的征文通知、投稿须知与征稿进展。`,
    path: "/papers",
  });
}

const statusLabels: Record<string, string> = {
  open: "征稿中",
  closed: "已截止",
};

function formatDate(value: Date | null): string {
  if (!value) return "";
  return value.toLocaleDateString("zh-CN", { timeZone: "Asia/Shanghai" });
}

export default async function PapersPage() {
  const rows = await getDb()
    .select()
    .from(callForPapers)
    .where(ne(callForPapers.status, "draft"))
    .orderBy(asc(callForPapers.status), desc(callForPapers.closesAt));

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <PortalHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-8">
        <h1 className="font-serif-cn text-3xl font-bold">征文投稿</h1>
        <p className="mt-2 text-sm text-ink/60">登录会员账号后可在征稿期内在线投稿，秘书处评审后将通过站内通知反馈结果。</p>

        {rows.length === 0 ? (
          <p className="mt-10 rounded-2xl border border-dashed border-ink/20 p-10 text-center text-sm text-ink/60">
            暂无征文通知。
          </p>
        ) : (
          <ul className="mt-8 space-y-4">
            {rows.map((row) => (
              <li key={row.id} className="rounded-2xl border border-ink/10 bg-white/60 p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      row.status === "open" ? "bg-bamboo/15 text-bamboo" : "bg-ink/10 text-ink/55"
                    }`}
                  >
                    {statusLabels[row.status] ?? row.status}
                  </span>
                  {row.closesAt ? (
                    <span className="text-xs text-ink/50">截止 {formatDate(row.closesAt)}</span>
                  ) : null}
                </div>
                <h2 className="mt-2 font-serif-cn text-xl font-bold">
                  <Link className="hover:text-bamboo" href={`/papers/${row.slug}`}>
                    {row.title}
                  </Link>
                </h2>
                {row.summary ? <p className="mt-1.5 text-sm leading-relaxed text-ink/65">{row.summary}</p> : null}
                <Link
                  className="mt-3 inline-flex h-9 items-center rounded-full border border-ink/15 px-4 text-xs font-medium text-ink/80 hover:bg-ink/5"
                  href={`/papers/${row.slug}`}
                >
                  查看详情与投稿 →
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
