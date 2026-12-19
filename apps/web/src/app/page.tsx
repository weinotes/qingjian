/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import Link from "next/link";
import { redirect } from "next/navigation";

import {
  activity,
  and,
  asc,
  category,
  desc,
  eq,
  getOrgPreset,
  inArray,
  page,
  post,
} from "@qingjian/core";
import { BrandMark } from "@qingjian/ui";

import { PortalFooter, PortalHeader, formatDate } from "@/components/portal-chrome";
import { getDb } from "@/lib/db";
import { isSetupInitialized } from "@/lib/setup-service";
import { getSiteConfig } from "@/lib/site";

export const dynamic = "force-dynamic";

function dayParts(value: Date | null): { day: string; ym: string } {
  if (!value) return { day: "--", ym: "" };
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return { day: pick("day"), ym: `${pick("year")}-${pick("month")}` };
}

export default async function HomePage() {
  if (!(await isSetupInitialized())) {
    redirect("/setup");
  }

  const db = getDb();
  const [site, categories, posts, activities, pages] = await Promise.all([
    getSiteConfig(),
    db
      .select()
      .from(category)
      .where(eq(category.isVisible, true))
      .orderBy(asc(category.sortOrder), asc(category.name)),
    db
      .select({
        id: post.id,
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt,
        isPinned: post.isPinned,
        publishedAt: post.publishedAt,
        categoryId: post.categoryId,
        categoryName: category.name,
      })
      .from(post)
      .leftJoin(category, eq(post.categoryId, category.id))
      .where(and(eq(post.status, "published"), eq(post.visibility, "public")))
      .orderBy(desc(post.isPinned), desc(post.publishedAt))
      .limit(60),
    db
      .select({
        id: activity.id,
        title: activity.title,
        slug: activity.slug,
        summary: activity.summary,
        location: activity.location,
        startAt: activity.startAt,
      })
      .from(activity)
      .where(inArray(activity.status, ["published", "registration_closed"]))
      .orderBy(asc(activity.startAt))
      .limit(3),
    db
      .select({ slug: page.slug, title: page.title })
      .from(page)
      .where(eq(page.status, "published"))
      .orderBy(asc(page.createdAt))
      .limit(6),
  ]);

  const preset = getOrgPreset(site.type);
  const pinned = posts.find((item) => item.isPinned) ?? posts[0] ?? null;
  const latest = posts.filter((item) => item !== pinned).slice(0, 6);
  const categorySections = categories
    .map((cat) => ({
      category: cat,
      posts: posts.filter((item) => item.categoryId === cat.id).slice(0, 5),
    }))
    .filter((section) => section.posts.length > 0 && section.category.name !== "通知公告")
    .slice(0, 3);

  const services = [
    { href: "/member/apply", label: "申请入会", hint: "在线填写申请" },
    { href: "/member", label: "会员中心", hint: "档案与通知" },
    { href: "/member/orders", label: "会费订单", hint: "缴费与续费" },
    { href: "/member/card", label: "电子会员卡", hint: "二维码核验" },
    { href: "/papers", label: "征文投稿", hint: "在线提交稿件" },
    { href: "/elections", label: "换届选举", hint: "在线投票" },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <PortalHeader />

      <main className="flex-1">
        {/* 横幅 */}
        <section className="relative overflow-hidden bg-ink text-paper">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_10%,rgba(158,42,43,0.5),transparent_46%),radial-gradient(circle_at_8%_92%,rgba(176,138,74,0.2),transparent_42%)]" />
          <div className="relative mx-auto grid w-full max-w-6xl gap-10 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              {site.englishName ? (
                <p className="text-[11px] tracking-[0.3em] text-paper/55">{site.englishName}</p>
              ) : null}
              <h1 className="site-hero mt-4 font-serif-cn text-3xl font-bold leading-tight tracking-wide sm:text-5xl">
                {site.name}
              </h1>
              <p className="mt-4 font-serif-cn text-lg tracking-wide text-paper/85 sm:text-xl">
                {site.slogan}
              </p>
              {site.description ? (
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-paper/65">
                  {site.description}
                </p>
              ) : null}
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/member/apply"
                  className="inline-flex h-11 items-center rounded-full bg-bamboo px-7 text-sm font-semibold text-paper transition-colors hover:bg-bamboo/90"
                >
                  申请入会
                </Link>
                <Link
                  href="/member"
                  className="inline-flex h-11 items-center rounded-full border border-paper/30 px-6 text-sm font-medium text-paper/90 transition-colors hover:bg-white/10"
                >
                  会员中心
                </Link>
                <Link
                  href="/papers"
                  className="inline-flex h-11 items-center rounded-full border border-paper/30 px-6 text-sm font-medium text-paper/90 transition-colors hover:bg-white/10"
                >
                  征文投稿
                </Link>
                <Link
                  href="/elections"
                  className="inline-flex h-11 items-center rounded-full border border-paper/30 px-6 text-sm font-medium text-paper/90 transition-colors hover:bg-white/10"
                >
                  换届选举
                </Link>
              </div>
            </div>
            <div className="hidden justify-self-end lg:block">
              <div className="flex h-52 w-52 items-center justify-center rounded-full border border-paper/15 bg-white/5">
                <div className="flex h-40 w-40 items-center justify-center rounded-full border border-gold/30">
                  <BrandMark size={108} />
                </div>
              </div>
            </div>
          </div>
          {pinned ? (
            <div className="relative border-t border-paper/10 bg-black/25">
              <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-5 py-3 text-sm sm:px-8">
                <span className="shrink-0 rounded-sm bg-bamboo px-2 py-0.5 text-[11px] font-medium tracking-wide text-paper">
                  置顶
                </span>
                <Link
                  className="min-w-0 flex-1 truncate text-paper/90 transition-colors hover:text-white"
                  href={`/posts/${pinned.slug}`}
                >
                  {pinned.title}
                </Link>
                <span className="hidden shrink-0 text-xs text-paper/45 sm:inline">
                  {formatDate(pinned.publishedAt)}
                </span>
              </div>
            </div>
          ) : null}
        </section>

        <div className="mx-auto w-full max-w-6xl space-y-12 px-5 py-10 sm:px-8 sm:py-12">
          {/* 通知公告 + 学术活动 + 会员服务 */}
          <section className="grid items-start gap-6 lg:grid-cols-3">
            <div className="min-w-0 rounded-2xl border border-ink/10 bg-white/70 p-5 sm:p-6 lg:col-span-2">
              <div className="flex items-center justify-between">
                <h2 className="society-heading text-xl">通知公告</h2>
                <Link className="text-xs font-medium text-bamboo hover:underline" href="/posts">
                  更多 ›
                </Link>
              </div>
              {latest.length === 0 ? (
                <p className="mt-6 text-sm text-ink/55">暂无公开内容。</p>
              ) : (
                <ul className="mt-4 divide-y divide-ink/10">
                  {latest.map((item) => {
                    const parts = dayParts(item.publishedAt);
                    return (
                      <li key={item.id}>
                        <Link
                          className="group flex items-center gap-4 py-3.5"
                          href={`/posts/${item.slug}`}
                        >
                          <span className="w-14 shrink-0 border-r border-ink/10 pr-3 text-center">
                            <span className="block font-serif-cn text-2xl font-bold leading-none text-bamboo">
                              {parts.day}
                            </span>
                            <span className="mt-1 block text-[10px] tracking-wide text-ink/45">
                              {parts.ym}
                            </span>
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium text-ink transition-colors group-hover:text-bamboo">
                              {item.title}
                            </span>
                            {item.excerpt ? (
                              <span className="mt-0.5 block truncate text-xs text-ink/50">
                                {item.excerpt}
                              </span>
                            ) : null}
                          </span>
                          {item.categoryName ? (
                            <span className="hidden shrink-0 rounded-sm bg-bamboo/10 px-2 py-0.5 text-xs text-bamboo sm:inline">
                              {item.categoryName}
                            </span>
                          ) : null}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="min-w-0 space-y-6">
              <div className="rounded-2xl border border-ink/10 bg-white/70 p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <h2 className="society-heading text-xl">{preset.terms.activityTitle}</h2>
                  <Link className="text-xs font-medium text-bamboo hover:underline" href="/activities">
                    更多 ›
                  </Link>
                </div>
                {activities.length === 0 ? (
                  <p className="mt-5 text-sm text-ink/55">暂无活动安排。</p>
                ) : (
                  <ul className="mt-4 space-y-4">
                    {activities.map((item) => {
                      const parts = dayParts(item.startAt);
                      return (
                        <li key={item.id}>
                          <Link className="group flex items-start gap-3" href={`/activities/${item.slug}`}>
                            <span className="w-14 shrink-0 rounded-xl border border-bamboo/25 bg-bamboo/5 py-2 text-center">
                              <span className="block font-serif-cn text-2xl font-bold leading-none text-bamboo">
                                {parts.day}
                              </span>
                              <span className="mt-1 block text-[10px] text-ink/45">{parts.ym}</span>
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-medium text-ink transition-colors group-hover:text-bamboo">
                                {item.title}
                              </span>
                              {item.location ? (
                                <span className="mt-0.5 block truncate text-xs text-ink/50">
                                  {item.location}
                                </span>
                              ) : null}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl border border-ink/10 bg-white/70 p-5 sm:p-6">
                <h2 className="society-heading text-xl">会员服务</h2>
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  {services.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="rounded-xl border border-ink/10 bg-paper/60 px-3.5 py-3 transition-colors hover:border-bamboo/40 hover:bg-bamboo/5"
                    >
                      <span className="block text-sm font-medium text-ink">{item.label}</span>
                      <span className="mt-0.5 block text-[11px] text-ink/45">{item.hint}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* 栏目动态 */}
          {categorySections.length > 0 ? (
            <section className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {categorySections.map(({ category: cat, posts: items }) => (
                <div key={cat.id} className="min-w-0 rounded-2xl border border-ink/10 bg-white/70 p-5 sm:p-6">
                  <div className="flex items-center justify-between">
                    <h2 className="society-heading text-xl">{cat.name}</h2>
                    <Link
                      className="text-xs font-medium text-bamboo hover:underline"
                      href={`/categories/${cat.slug}`}
                    >
                      更多 ›
                    </Link>
                  </div>
                  <ul className="mt-4 space-y-3">
                    {items.map((item) => (
                      <li key={item.id}>
                        <Link
                          className="group block border-b border-dashed border-ink/10 pb-3 last:border-0 last:pb-0"
                          href={`/posts/${item.slug}`}
                        >
                          <span className="block truncate text-sm font-medium text-ink transition-colors group-hover:text-bamboo">
                            {item.title}
                          </span>
                          <span className="mt-1 block text-xs text-ink/45">
                            {formatDate(item.publishedAt)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          ) : null}

          {/* 组织概况 */}
          {pages.length > 0 ? (
            <section className="rounded-2xl border border-ink/10 bg-white/70 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="society-heading text-xl">{preset.terms.shortName}概况</h2>
                <span className="text-xs text-ink/45">
                  了解{preset.terms.shortName}的宗旨、章程与组织架构
                </span>
              </div>
              <div className="mt-4 flex flex-wrap gap-2.5">
                {pages.map((item) => (
                  <Link
                    key={item.slug}
                    href={`/pages/${item.slug}`}
                    className="inline-flex items-center gap-2 rounded-full border border-ink/15 px-4 py-2 text-sm text-ink/80 transition-colors hover:border-bamboo/40 hover:bg-bamboo/5 hover:text-bamboo"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-bamboo" />
                    {item.title}
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          {/* 入会引导 */}
          <section className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-bamboo px-6 py-7 text-paper sm:flex-row sm:items-center sm:px-8">
            <div>
              <h2 className="font-serif-cn text-xl font-bold tracking-wide">
                欢迎加入{site.name}
              </h2>
              <p className="mt-1.5 text-sm text-paper/80">
                在线提交入会申请，审核通过并完成会费缴纳后即可享受会员权益。
              </p>
            </div>
            <Link
              href="/member/apply"
              className="inline-flex h-11 shrink-0 items-center rounded-full bg-paper px-6 text-sm font-semibold text-bamboo transition-colors hover:bg-white"
            >
              立即申请入会
            </Link>
          </section>
        </div>
      </main>

      <PortalFooter />
    </div>
  );
}
