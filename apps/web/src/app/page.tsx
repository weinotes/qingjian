/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import {
  activity,
  and,
  asc,
  banner,
  category,
  desc,
  eq,
  getOrgPreset,
  inArray,
  isRegistrationWindowOpen,
  media,
  memberWork,
  page,
  post,
} from "@qingjian/core";

import { HomeHeroCarousel } from "@/components/home-hero-carousel";
import { PortalFooter, PortalHeader, formatDate } from "@/components/portal-chrome";
import { getDb } from "@/lib/db";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { isSetupInitialized } from "@/lib/setup-service";
import { getDirectorySettings, getSeoSettings, getSiteConfig } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const [site, seo] = await Promise.all([getSiteConfig(), getSeoSettings()]);
  return buildPageMetadata({
    site,
    title: seo.title,
    description: seo.description,
    keywords: seo.keywords,
    path: "/",
  });
}

function dayParts(value: Date | null): { day: string; ym: string; year: string; month: string } {
  if (!value) return { day: "--", ym: "", year: "", month: "" };
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const year = pick("year");
  const month = pick("month");
  return { day: pick("day"), ym: `${year}-${month}`, year, month };
}

function SectionHeading({
  title,
  english,
  href,
}: {
  title: string;
  english: string;
  href?: string;
}) {
  return (
    <div className="flex items-end justify-between gap-3 border-b border-ink/10 pb-3">
      <div>
        <h2 className="font-serif-cn text-xl font-bold tracking-wide text-ink sm:text-[22px]">
          {title}
        </h2>
        <p className="mt-1 text-[10px] font-medium tracking-[0.24em] text-bamboo/70">{english}</p>
      </div>
      {href ? (
        <Link
          className="shrink-0 text-xs font-medium text-ink/55 transition-colors hover:text-bamboo"
          href={href}
        >
          更多 ›
        </Link>
      ) : null}
    </div>
  );
}

export default async function HomePage() {
  if (!(await isSetupInitialized())) {
    redirect("/setup");
  }

  const db = getDb();
  const [site, categories, posts, activities, pages, directory, banners, works] = await Promise.all([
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
        coverKey: media.storageKey,
      })
      .from(post)
      .leftJoin(category, eq(post.categoryId, category.id))
      .leftJoin(media, eq(post.coverMediaId, media.id))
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
        endAt: activity.endAt,
        registrationStartAt: activity.registrationStartAt,
        registrationEndAt: activity.registrationEndAt,
        status: activity.status,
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
      .limit(12),
    getDirectorySettings(),
    db
      .select({
        id: banner.id,
        title: banner.title,
        subtitle: banner.subtitle,
        linkUrl: banner.linkUrl,
        coverKey: media.storageKey,
      })
      .from(banner)
      .leftJoin(media, eq(banner.imageMediaId, media.id))
      .where(eq(banner.isActive, true))
      .orderBy(asc(banner.sortOrder), asc(banner.createdAt))
      .limit(6),
    db
      .select({
        id: memberWork.id,
        title: memberWork.title,
        workType: memberWork.workType,
        authorName: memberWork.authorName,
        publishedAt: memberWork.publishedAt,
        coverKey: media.storageKey,
      })
      .from(memberWork)
      .leftJoin(media, eq(memberWork.coverMediaId, media.id))
      .where(eq(memberWork.status, "published"))
      .orderBy(desc(memberWork.publishedAt))
      .limit(3),
  ]);

  const preset = getOrgPreset(site.type);
  const pinned = posts.find((item) => item.isPinned) ?? posts[0] ?? null;
  const featuredSource = pinned ? [pinned, ...posts.filter((item) => item.id !== pinned.id)] : posts;
  const featuredSlides = featuredSource.slice(0, 4).map((item) => ({
    id: item.id,
    title: item.title,
    excerpt: item.excerpt,
    href: `/posts/${item.slug}`,
    external: false,
    dateLabel: formatDate(item.publishedAt),
    coverUrl: item.coverKey ? `/uploads/${item.coverKey}` : null,
  }));
  const bannerSlides = banners
    .filter((item) => item.coverKey)
    .map((item) => ({
      id: item.id,
      title: item.title,
      excerpt: item.subtitle,
      href: item.linkUrl,
      external: /^https?:\/\//i.test(item.linkUrl ?? ""),
      dateLabel: undefined,
      coverUrl: item.coverKey ? `/uploads/${item.coverKey}` : null,
    }));
  const slides = bannerSlides.length > 0 ? bannerSlides : featuredSlides;

  const workTypeLabels: Record<string, string> = {
    poetry: "诗词",
    calligraphy: "书法",
    painting: "绘画",
    other: "其他",
  };

  const noticeCategory =
    categories.find((item) => item.slug === "notices" || item.name === "通知公告") ?? null;
  const notices = noticeCategory
    ? posts.filter((item) => item.categoryId === noticeCategory.id).slice(0, 6)
    : posts.slice(0, 6);

  const newsCategory =
    categories.find(
      (item) =>
        item.id !== noticeCategory?.id &&
        (item.name === preset.terms.newsTitle || item.slug === "news"),
    ) ?? categories.find((item) => item.id !== noticeCategory?.id) ?? null;
  const newsPosts = newsCategory
    ? posts.filter((item) => item.categoryId === newsCategory.id).slice(0, 5)
    : posts.filter((item) => item.categoryId !== noticeCategory?.id).slice(0, 5);
  const newsTitle = newsCategory?.name ?? preset.terms.newsTitle;

  const categorySections = categories
    .filter((item) => item.id !== noticeCategory?.id && item.id !== newsCategory?.id)
    .map((cat) => ({
      category: cat,
      posts: posts.filter((item) => item.categoryId === cat.id).slice(0, 4),
    }))
    .filter((section) => section.posts.length > 0)
    .slice(0, 3);

  const joinPage = pages.find((item) => item.slug === "join") ?? null;
  const guideHref = joinPage ? `/pages/${joinPage.slug}` : "/member/apply";
  const quickLinks = [
    { href: "/member/apply", label: "申请入会", hint: "在线填写申请" },
    { href: "/member/orders", label: "会费订单", hint: "缴费与续费" },
    { href: "/member/card", label: "电子会员卡", hint: "二维码核验" },
    { href: "/papers", label: "征文投稿", hint: "在线提交稿件" },
    { href: "/elections", label: "换届选举", hint: "在线投票" },
    ...(directory.enabled
      ? [{ href: "/members", label: "会员名录", hint: "有效会员展示" }]
      : []),
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <PortalHeader />

      <main className="flex-1">
        <HomeHeroCarousel
          siteName={site.name}
          englishName={site.englishName}
          slogan={site.slogan}
          slides={slides}
          eyebrow={bannerSlides.length > 0 ? "专题推荐" : "首页新闻"}
        />

        <div className="mx-auto w-full max-w-6xl space-y-12 px-5 py-10 sm:px-8 sm:py-12">
          {/* 学会动态 + 通知公告 + 会员服务侧栏 */}
          <section className="grid items-start gap-8 lg:grid-cols-[1.05fr_1fr_310px]">
            <div className="min-w-0">
              <SectionHeading
                title={newsTitle}
                english="NEWS"
                href={newsCategory ? `/categories/${newsCategory.slug}` : "/posts"}
              />
              {newsPosts.length === 0 ? (
                <p className="mt-6 text-sm text-ink/55">暂无公开动态。</p>
              ) : (
                <ul className="mt-4">
                  {newsPosts.map((item, index) => (
                    <li
                      key={item.id}
                      className="border-b border-ink/10 pb-4 pt-4 first:pt-1 last:border-0"
                    >
                      <Link className="group block" href={`/posts/${item.slug}`}>
                        <span className="block text-xs font-medium tracking-wide text-bamboo/80">
                          {formatDate(item.publishedAt)}
                        </span>
                        <span
                          className={
                            index === 0
                              ? "mt-1.5 block font-serif-cn text-lg font-bold leading-snug text-ink transition-colors group-hover:text-bamboo"
                              : "mt-1.5 block text-sm font-medium leading-snug text-ink transition-colors group-hover:text-bamboo"
                          }
                        >
                          {item.title}
                        </span>
                        {item.excerpt ? (
                          <span
                            className={`mt-1.5 block text-xs leading-relaxed text-ink/55 ${
                              index === 0 ? "line-clamp-2" : "line-clamp-1"
                            }`}
                          >
                            {item.excerpt}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="min-w-0">
              <SectionHeading
                title="通知公告"
                english="ANNOUNCEMENTS"
                href={noticeCategory ? `/categories/${noticeCategory.slug}` : "/posts"}
              />
              {notices.length === 0 ? (
                <p className="mt-6 text-sm text-ink/55">暂无通知公告。</p>
              ) : (
                <ul className="mt-4 space-y-4">
                  {notices.map((item) => {
                    const parts = dayParts(item.publishedAt);
                    return (
                      <li key={item.id}>
                        <Link className="group flex items-start gap-3.5" href={`/posts/${item.slug}`}>
                          <span className="flex w-14 shrink-0 flex-col items-center rounded-md border border-bamboo/30 bg-white px-1 py-1.5 text-center">
                            <span className="font-serif-cn text-xl font-bold leading-none text-bamboo">
                              {parts.day}
                            </span>
                            <span className="mt-1 text-[9px] leading-tight text-ink/45">
                              {parts.month ? `${parts.month}月` : ""}
                            </span>
                            <span className="mt-0.5 text-[9px] leading-tight text-ink/40">
                              {parts.year ?? ""}
                            </span>
                          </span>
                          <span className="min-w-0 flex-1 pt-0.5">
                            <span className="line-clamp-2 text-sm font-medium leading-snug text-ink transition-colors group-hover:text-bamboo">
                              {item.title}
                            </span>
                            {item.excerpt ? (
                              <span className="mt-1 line-clamp-1 text-xs text-ink/50">
                                {item.excerpt}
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

            <aside className="min-w-0 space-y-5">
              <div className="relative overflow-hidden rounded-xl bg-ink p-6 text-paper">
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_0%,rgba(158,42,43,0.55),transparent_55%)]" />
                <div className="relative">
                  <h2 className="font-serif-cn text-xl font-bold tracking-wide">会员服务</h2>
                  <p className="mt-1 text-[10px] font-medium tracking-[0.24em] text-paper/45">
                    MEMBER SERVICES
                  </p>
                  <p className="mt-3 text-xs leading-relaxed text-paper/70">
                    {preset.terms.memberServiceDescription}
                  </p>
                  <div className="mt-5 grid gap-2.5">
                    <Link
                      href={guideHref}
                      className="inline-flex h-10 items-center justify-center rounded-md bg-paper text-sm font-semibold text-ink transition-colors hover:bg-white"
                    >
                      入会指南
                    </Link>
                    <Link
                      href="/member"
                      className="inline-flex h-10 items-center justify-center rounded-md border border-paper/30 text-sm font-medium text-paper transition-colors hover:bg-white/10"
                    >
                      会员系统
                    </Link>
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-ink/10 bg-white/70 p-5">
                <h3 className="font-serif-cn text-base font-bold text-ink">快捷服务</h3>
                <ul className="mt-3 divide-y divide-ink/5 text-sm">
                  {quickLinks.map((item) => (
                    <li key={item.href}>
                      <Link
                        className="group flex items-center justify-between gap-2 py-2.5 transition-colors"
                        href={item.href}
                      >
                        <span className="font-medium text-ink/85 group-hover:text-bamboo">
                          {item.label}
                        </span>
                        <span className="text-[11px] text-ink/40 group-hover:text-bamboo/70">
                          {item.hint} ›
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
          </section>

          {/* 学术活动 */}
          <section>
            <SectionHeading title={preset.terms.activityTitle} english="ACTIVITIES" href="/activities" />
            {activities.length === 0 ? (
              <p className="mt-6 text-sm text-ink/55">暂无活动安排。</p>
            ) : (
              <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {activities.map((item) => {
                  const parts = dayParts(item.startAt);
                  const open = isRegistrationWindowOpen({
                    status: item.status,
                    registrationStartAt: item.registrationStartAt,
                    registrationEndAt: item.registrationEndAt,
                  });
                  return (
                    <Link
                      key={item.id}
                      href={`/activities/${item.slug}`}
                      className="group flex gap-4 rounded-xl border border-ink/10 bg-white/70 p-4 transition-colors hover:border-bamboo/40"
                    >
                      <span className="flex w-14 shrink-0 flex-col items-center self-start rounded-md border border-bamboo/25 bg-bamboo/5 py-2 text-center">
                        <span className="font-serif-cn text-2xl font-bold leading-none text-bamboo">
                          {parts.day}
                        </span>
                        <span className="mt-1 text-[10px] text-ink/45">{parts.ym}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={`inline-flex rounded-sm px-1.5 py-0.5 text-[10px] font-medium ${
                            open ? "bg-bamboo/10 text-bamboo" : "bg-ink/5 text-ink/50"
                          }`}
                        >
                          {open
                            ? "报名中"
                            : item.status === "registration_closed"
                              ? "报名截止"
                              : "已发布"}
                        </span>
                        <span className="mt-1.5 block truncate font-medium text-ink transition-colors group-hover:text-bamboo">
                          {item.title}
                        </span>
                        {item.location ? (
                          <span className="mt-0.5 block truncate text-xs text-ink/50">
                            {item.location}
                          </span>
                        ) : null}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          {/* 其他栏目 */}
          {categorySections.length > 0 ? (
            <section className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              {categorySections.map(({ category: cat, posts: items }) => (
                <div key={cat.id} className="min-w-0">
                  <SectionHeading
                    title={cat.name}
                    english="COLUMN"
                    href={`/categories/${cat.slug}`}
                  />
                  <ul className="mt-4">
                    {items.map((item) => (
                      <li key={item.id} className="border-b border-ink/10 py-3 first:pt-1">
                        <Link className="group block" href={`/posts/${item.slug}`}>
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

          {/* 会员作品 */}
          {works.length > 0 ? (
            <section>
              <SectionHeading title="会员作品" english="MEMBER WORKS" href="/works" />
              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {works.map((work) => (
                  <Link
                    key={work.id}
                    href={`/works/${work.id}`}
                    className="group overflow-hidden rounded-xl border border-ink/10 bg-white/70 transition-colors hover:border-bamboo/40"
                  >
                    {work.coverKey ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`/uploads/${work.coverKey}`}
                        alt={work.title}
                        loading="lazy"
                        decoding="async"
                        className="h-44 w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-44 items-center justify-center bg-paper/70 font-serif-cn text-2xl text-bamboo/35">
                        {work.title.slice(0, 4)}
                      </div>
                    )}
                    <div className="p-4">
                      <span className="inline-flex rounded-sm bg-bamboo/10 px-1.5 py-0.5 text-[10px] font-medium text-bamboo">
                        {workTypeLabels[work.workType] ?? work.workType}
                      </span>
                      <p className="mt-2 truncate font-serif-cn text-lg font-bold text-ink transition-colors group-hover:text-bamboo">
                        {work.title}
                      </p>
                      <p className="mt-1 text-xs text-ink/50">
                        {work.authorName ?? "会员"} · {formatDate(work.publishedAt)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          {/* 组织概况 */}
          {pages.length > 0 ? (
            <section>
              <SectionHeading title={preset.terms.profileTitle} english="ABOUT US" href="/pages" />
              <div className="mt-6 grid gap-6 lg:grid-cols-[1.05fr_1fr]">
                <div className="rounded-xl border border-ink/10 bg-white/70 p-6">
                  <p className="font-serif-cn text-lg font-semibold tracking-wide text-ink">
                    {site.slogan}
                  </p>
                  {site.description ? (
                    <p className="mt-3 text-sm leading-relaxed text-ink/65">{site.description}</p>
                  ) : null}
                  <Link
                    className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-bamboo hover:underline"
                    href="/pages"
                  >
                    了解{preset.terms.shortName}概况 →
                  </Link>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {pages.slice(0, 4).map((item, index) => (
                    <Link
                      key={item.slug}
                      href={`/pages/${item.slug}`}
                      className="group flex items-center justify-between gap-3 rounded-xl border border-ink/10 bg-white/70 px-4 py-4 transition-colors hover:border-bamboo/40 hover:bg-bamboo/5"
                    >
                      <span>
                        <span className="block text-[11px] font-medium tracking-[0.2em] text-bamboo/70">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="mt-1 block font-medium text-ink group-hover:text-bamboo">
                          {item.title}
                        </span>
                      </span>
                      <span aria-hidden className="text-bamboo/50">
                        →
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </section>
          ) : null}

          {/* 入会引导 */}
          <section className="flex flex-col items-start justify-between gap-4 rounded-xl bg-bamboo px-6 py-7 text-paper sm:flex-row sm:items-center sm:px-8">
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
              className="inline-flex h-11 shrink-0 items-center rounded-md bg-paper px-6 text-sm font-semibold text-bamboo transition-colors hover:bg-white"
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
