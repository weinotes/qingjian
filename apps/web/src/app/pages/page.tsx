/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

import { asc, eq, page } from "@qingjian/core";

import { PortalFooter, PortalHeader } from "@/components/portal-chrome";
import { JsonLd } from "@/components/seo/json-ld";
import { getDb } from "@/lib/db";
import { breadcrumbJsonLd, webPageJsonLd } from "@/lib/seo/json-ld";
import { absoluteUrl, buildPageMetadata, siteBaseUrl } from "@/lib/seo/metadata";
import { getSiteConfig } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const [site, rows] = await Promise.all([
    getSiteConfig(),
    getDb()
      .select({ title: page.title, slug: page.slug })
      .from(page)
      .where(eq(page.status, "published"))
      .orderBy(asc(page.createdAt)),
  ]);
  const presetTitle = `${site.name}概况`;
  return buildPageMetadata({
    site,
    title: `${presetTitle} · ${site.name}`,
    description: rows.length
      ? `${site.name}概况：${rows.map((item) => item.title).join("、")}`
      : site.description,
    path: "/pages",
  });
}

export default async function PagesIndexPage() {
  const [site, rows] = await Promise.all([
    getSiteConfig(),
    getDb()
      .select({ slug: page.slug, title: page.title })
      .from(page)
      .where(eq(page.status, "published"))
      .orderBy(asc(page.createdAt)),
  ]);
  const base = siteBaseUrl();
  const indexUrl = absoluteUrl("/pages", base);
  const jsonLd = [
    webPageJsonLd({
      name: `${site.name}概况`,
      description: site.description,
      url: indexUrl,
      siteName: site.name,
      siteUrl: base,
    }),
    breadcrumbJsonLd([
      { name: "首页", url: `${base}/` },
      { name: "概况", url: indexUrl },
    ]),
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <PortalHeader />
      <JsonLd data={jsonLd} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-8 sm:py-12">
        <div className="border-b border-ink/10 pb-5">
          <h1 className="font-serif-cn text-2xl font-bold tracking-wide text-ink sm:text-3xl">
            {site.name}概况
          </h1>
          <p className="mt-1 text-[11px] font-medium tracking-[0.24em] text-bamboo/70">
            ABOUT US
          </p>
        </div>
        {site.description ? (
          <p className="mt-6 max-w-3xl text-sm leading-relaxed text-ink/70">{site.description}</p>
        ) : null}

        {rows.length === 0 ? (
          <p className="mt-10 rounded-xl border border-dashed border-ink/20 p-10 text-center text-sm text-ink/60">
            暂无已发布的概况内容。
          </p>
        ) : (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((item, index) => (
              <Link
                key={item.slug}
                href={`/pages/${item.slug}`}
                className="group flex items-center justify-between gap-4 rounded-xl border border-ink/10 bg-white/70 px-5 py-5 transition-colors hover:border-bamboo/40 hover:bg-bamboo/5"
              >
                <span>
                  <span className="block text-[11px] font-medium tracking-[0.2em] text-bamboo/70">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="mt-1.5 block font-serif-cn text-lg font-bold text-ink group-hover:text-bamboo">
                    {item.title}
                  </span>
                </span>
                <span aria-hidden className="text-lg text-bamboo/50 transition-transform group-hover:translate-x-0.5">
                  →
                </span>
              </Link>
            ))}
          </div>
        )}
      </main>
      <PortalFooter />
    </div>
  );
}
