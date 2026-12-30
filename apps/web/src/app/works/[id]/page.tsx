/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { and, eq, media, memberWork } from "@qingjian/core";

import { PortalFooter, PortalHeader, formatDate } from "@/components/portal-chrome";
import { JsonLd } from "@/components/seo/json-ld";
import { getDb } from "@/lib/db";
import { articleJsonLd, breadcrumbJsonLd } from "@/lib/seo/json-ld";
import { absoluteUrl, buildPageMetadata, siteBaseUrl } from "@/lib/seo/metadata";
import { getSiteConfig } from "@/lib/site";
import { WORK_TYPE_LABELS } from "@/lib/works/labels";

export const dynamic = "force-dynamic";

async function getWork(id: string) {
  const rows = await getDb()
    .select({ work: memberWork, coverKey: media.storageKey })
    .from(memberWork)
    .leftJoin(media, eq(memberWork.coverMediaId, media.id))
    .where(and(eq(memberWork.id, id), eq(memberWork.status, "published")));
  return rows[0] ?? null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const [row, site] = await Promise.all([getWork(id), getSiteConfig()]);
  if (!row) return { title: `未找到作品 · ${site.name}` };
  const typeLabel = WORK_TYPE_LABELS[row.work.workType] ?? "作品";
  return buildPageMetadata({
    site,
    title: `${row.work.title} · ${typeLabel} · ${site.name}`,
    description:
      row.work.content.trim().slice(0, 150) ||
      `${site.name}会员${row.work.authorName ?? ""}的${typeLabel}作品。`,
    path: `/works/${row.work.id}`,
    imagePath: row.coverKey ? `/uploads/${row.coverKey}` : null,
    type: "article",
    publishedTime: row.work.publishedAt ? row.work.publishedAt.toISOString() : null,
    modifiedTime: row.work.updatedAt.toISOString(),
    authors: row.work.authorName ? [row.work.authorName] : undefined,
  });
}

export default async function WorkDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [row, site] = await Promise.all([getWork(id), getSiteConfig()]);
  if (!row) notFound();
  const work = row.work;
  const base = siteBaseUrl();
  const workUrl = absoluteUrl(`/works/${work.id}`, base);
  const typeLabel = WORK_TYPE_LABELS[work.workType] ?? "作品";
  const jsonLd = [
    articleJsonLd({
      title: work.title,
      description: work.content.trim().slice(0, 150) || `${typeLabel}作品`,
      url: workUrl,
      imageUrl: row.coverKey ? absoluteUrl(`/uploads/${row.coverKey}`, base) : null,
      datePublished: work.publishedAt,
      dateModified: work.updatedAt,
      authorName: work.authorName,
      siteName: site.name,
      logoUrl: absoluteUrl("/icons/icon-512.png", base),
    }),
    breadcrumbJsonLd([
      { name: "首页", url: `${base}/` },
      { name: "会员作品", url: `${base}/works` },
      { name: work.title, url: workUrl },
    ]),
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <PortalHeader />
      <JsonLd data={jsonLd} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-10 sm:px-8 sm:py-12">
        <p className="text-sm">
          <Link className="text-bamboo hover:underline" href="/works">
            ← 返回会员作品
          </Link>
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-sm bg-bamboo/10 px-1.5 py-0.5 font-medium text-bamboo">
            {typeLabel}
          </span>
          {work.publishedAt ? (
            <span className="text-ink/45">{formatDate(work.publishedAt)}</span>
          ) : null}
        </div>
        <h1 className="mt-3 font-serif-cn text-3xl font-bold leading-snug sm:text-4xl">
          {work.title}
        </h1>
        <p className="mt-3 text-sm text-ink/55">作者：{work.authorName ?? "会员"}</p>

        {row.coverKey ? (
          <div className="mt-6 overflow-hidden rounded-xl border border-ink/10 bg-white/60">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/uploads/${row.coverKey}`}
              alt={work.title}
              className="max-h-[70vh] w-full object-contain"
            />
          </div>
        ) : null}

        {work.content ? (
          <div className="mt-7 whitespace-pre-wrap font-serif-cn text-lg leading-loose text-ink/85">
            {work.content}
          </div>
        ) : null}

        <p className="mt-10 text-sm">
          <Link className="text-bamboo hover:underline" href="/works">
            ← 返回会员作品
          </Link>
        </p>
      </main>
      <PortalFooter />
    </div>
  );
}
