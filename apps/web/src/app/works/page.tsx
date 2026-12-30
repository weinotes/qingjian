/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

import { desc, eq, media, memberWork } from "@qingjian/core";

import { PortalFooter, PortalHeader, formatDate } from "@/components/portal-chrome";
import { JsonLd } from "@/components/seo/json-ld";
import { getDb } from "@/lib/db";
import { breadcrumbJsonLd, webPageJsonLd } from "@/lib/seo/json-ld";
import { absoluteUrl, buildPageMetadata, siteBaseUrl } from "@/lib/seo/metadata";
import { getSiteConfig } from "@/lib/site";
import { WORK_TYPE_LABELS, isWorkType } from "@/lib/works/labels";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteConfig();
  return buildPageMetadata({
    site,
    title: `会员作品 · ${site.name}`,
    description: `${site.name}会员创作的诗词、书法、绘画等作品展示。`,
    path: "/works",
  });
}

const TYPE_FILTERS = [
  { value: "", label: "全部" },
  { value: "poetry", label: "诗词" },
  { value: "calligraphy", label: "书法" },
  { value: "painting", label: "绘画" },
  { value: "other", label: "其他" },
];

export default async function WorksPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const { type } = await searchParams;
  const activeType = isWorkType(type) ? (type as string) : "";
  const db = getDb();
  const base = siteBaseUrl();
  const [site, rows] = await Promise.all([
    getSiteConfig(),
    db
      .select({ work: memberWork, coverKey: media.storageKey })
      .from(memberWork)
      .leftJoin(media, eq(memberWork.coverMediaId, media.id))
      .where(eq(memberWork.status, "published"))
      .orderBy(desc(memberWork.publishedAt))
      .limit(60),
  ]);
  const filtered = activeType
    ? rows.filter((item) => item.work.workType === activeType)
    : rows;
  const pageUrl = absoluteUrl("/works", base);
  const jsonLd = [
    webPageJsonLd({
      name: "会员作品",
      description: `${site.name}会员创作的诗词、书法、绘画等作品展示。`,
      url: pageUrl,
      siteName: site.name,
      siteUrl: base,
    }),
    breadcrumbJsonLd([
      { name: "首页", url: `${base}/` },
      { name: "会员作品", url: pageUrl },
    ]),
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <PortalHeader />
      <JsonLd data={jsonLd} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-8 sm:py-12">
        <div className="border-b border-ink/10 pb-5">
          <h1 className="font-serif-cn text-2xl font-bold tracking-wide text-ink sm:text-3xl">
            会员作品
          </h1>
          <p className="mt-1 text-[11px] font-medium tracking-[0.24em] text-bamboo/70">
            MEMBER WORKS
          </p>
        </div>
        <nav className="mt-5 flex flex-wrap items-center gap-2 text-sm">
          {TYPE_FILTERS.map((item) => {
            const active = activeType === item.value;
            return (
              <Link
                key={item.value}
                href={item.value ? `/works?type=${item.value}` : "/works"}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-bamboo bg-bamboo text-paper"
                    : "border-ink/15 text-ink/70 hover:border-bamboo/40 hover:text-bamboo"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {filtered.length === 0 ? (
          <p className="mt-10 rounded-xl border border-dashed border-ink/20 p-10 text-center text-sm text-ink/60">
            暂无公开作品。
          </p>
        ) : (
          <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map(({ work, coverKey }) => (
              <Link
                key={work.id}
                href={`/works/${work.id}`}
                className="group overflow-hidden rounded-xl border border-ink/10 bg-white/70 transition-colors hover:border-bamboo/40"
              >
                {coverKey ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/uploads/${coverKey}`}
                    alt={work.title}
                    loading="lazy"
                    decoding="async"
                    className="h-56 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-56 items-center justify-center bg-paper/70 p-6 text-center font-serif-cn text-2xl leading-relaxed text-bamboo/40">
                    {work.title.slice(0, 6)}
                  </div>
                )}
                <div className="p-5">
                  <span className="inline-flex rounded-sm bg-bamboo/10 px-1.5 py-0.5 text-[10px] font-medium text-bamboo">
                    {WORK_TYPE_LABELS[work.workType] ?? work.workType}
                  </span>
                  <h2 className="mt-2 font-serif-cn text-lg font-bold text-ink transition-colors group-hover:text-bamboo">
                    {work.title}
                  </h2>
                  <p className="mt-1 text-xs text-ink/50">
                    {work.authorName ?? "会员"} · {formatDate(work.publishedAt)}
                  </p>
                  {work.content ? (
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink/60">
                      {work.content}
                    </p>
                  ) : null}
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
      <PortalFooter />
    </div>
  );
}
