import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { BrandMark } from "@qingjian/ui";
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
  type HomeSectionId,
} from "@qingjian/core";

import {
  ModuleBand,
  shortDate,
  type BandColumn,
  type ColumnItem,
} from "@/components/portal/home-sections";
import { getDb } from "@/lib/db";
import { isSetupInitialized } from "@/lib/setup-service";
import { getDirectorySettings, getSeoSettings, getSiteConfig } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeoSettings();
  return {
    title: seo.title,
    description: seo.description,
    keywords: seo.keywords,
  };
}

export default async function HomePage() {
  if (!(await isSetupInitialized())) {
    redirect("/setup");
  }

  const [site, directory] = await Promise.all([getSiteConfig(), getDirectorySettings()]);
  const preset = getOrgPreset(site.type);
  const { terms } = preset;
  const db = getDb();

  const [categories, latestPosts, activities, pages] = await Promise.all([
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
        publishedAt: post.publishedAt,
        isPinned: post.isPinned,
        categoryId: post.categoryId,
        categoryName: category.name,
        categorySlug: category.slug,
      })
      .from(post)
      .leftJoin(category, eq(post.categoryId, category.id))
      .where(and(eq(post.status, "published"), eq(post.visibility, "public")))
      .orderBy(desc(post.isPinned), desc(post.publishedAt))
      .limit(20),
    db
      .select()
      .from(activity)
      .where(inArray(activity.status, ["published", "registration_closed"]))
      .orderBy(asc(activity.startAt))
      .limit(6),
    db
      .select({ id: page.id, title: page.title, slug: page.slug })
      .from(page)
      .where(eq(page.status, "published"))
      .orderBy(asc(page.createdAt), asc(page.slug))
      .limit(6),
  ]);

  const noticesCategory =
    categories.find((c) => c.slug === "notices") ?? categories[0] ?? null;
  const noticesList = noticesCategory
    ? latestPosts.filter((p) => p.categoryId === noticesCategory.id).slice(0, 6)
    : latestPosts.slice(0, 6);
  const newsList = latestPosts
    .filter((p) => p.categoryId && p.categoryId !== noticesCategory?.id)
    .slice(0, 5);
  const featured = latestPosts.find((p) => p.isPinned) ?? latestPosts[0] ?? null;
  const featuredLinks = latestPosts.slice(0, 4);
  const highlightActivity = activities[0] ?? null;
  const navPages = pages.slice(0, 4);
  const contactItems: ColumnItem[] = [
    site.address ? { id: "address", title: `地址：${site.address}` } : null,
    site.email
      ? { id: "email", title: `邮箱：${site.email}`, href: `mailto:${site.email}` }
      : null,
    site.phone ? { id: "phone", title: `电话：${site.phone}`, href: `tel:${site.phone}` } : null,
    site.icp ? { id: "icp", title: `ICP 备案：${site.icp}` } : null,
  ].filter((item): item is ColumnItem => item !== null);

  function buildMainColumn(id: HomeSectionId): BandColumn | null {
    if (id === "notices") {
      return {
        key: "notices",
        title: noticesCategory?.name ?? "通知公告",
        href: noticesCategory ? `/categories/${noticesCategory.slug}` : "/posts",
        items: noticesList.map((item) => ({
          id: item.id,
          title: item.title,
          href: `/posts/${item.slug}`,
          meta: shortDate(item.publishedAt).full || undefined,
        })),
      };
    }
    if (id === "activities") {
      return {
        key: "activities",
        title: terms.activityTitle,
        href: "/activities",
        items: activities.map((item) => ({
          id: item.id,
          title: item.title,
          href: `/activities/${item.slug}`,
          meta: shortDate(item.startAt).full || undefined,
        })),
      };
    }
    if (id === "news") {
      return {
        key: "news",
        title: terms.newsTitle,
        href: "/posts",
        items: newsList.map((item) => ({
          id: item.id,
          title: item.title,
          href: `/posts/${item.slug}`,
          meta: shortDate(item.publishedAt).full || undefined,
        })),
      };
    }
    return null;
  }

  const mainColumns = preset.homeSections
    .filter((section) => section.area === "main")
    .map((section) => buildMainColumn(section.id))
    .filter((column): column is BandColumn => column !== null);

  const serviceColumns: BandColumn[] = [
    {
      key: "services",
      title: "会员服务",
      items: [
        { id: "apply", title: "申请入会", href: "/member/apply", meta: "在线办理" },
        { id: "member", title: "会员中心", href: "/member", meta: "会员档案" },
        { id: "orders", title: "会费订单", href: "/member/orders", meta: "缴纳会费" },
        { id: "activities", title: `${terms.activityTitle}报名`, href: "/activities", meta: "查看活动" },
      ],
    },
    {
      key: "about",
      title: terms.profileTitle,
      items: pages.map((item) => ({
        id: item.id,
        title: item.title,
        href: `/pages/${item.slug}`,
        meta: "查看",
      })),
      emptyText: "暂无概况页面",
    },
    {
      key: "contact",
      title: "联系我们",
      items: contactItems,
      emptyText: "联系方式待补充",
    },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      {/* Utility bar */}
      <div className="bg-ink text-paper/85">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-xs sm:px-8">
          <span className="hidden sm:inline">欢迎访问{site.name}官方网站</span>
          <nav className="flex items-center gap-5">
            <Link className="transition-colors hover:text-paper" href="/login">
              登录
            </Link>
            <Link className="transition-colors hover:text-paper" href="/register">
              注册
            </Link>
            <Link className="transition-colors hover:text-paper" href="/member">
              会员中心
            </Link>
            <Link className="transition-colors hover:text-paper" href="/member/apply">
              入会申请
            </Link>
          </nav>
        </div>
      </div>

      {/* Header: logo left, multi-row navigation right */}
      <header className="border-b-2 border-ink bg-paper">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-5 py-6 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
          <div className="flex flex-col gap-2">
            <Link href="/" className="flex items-center gap-3">
              <BrandMark size={60} />
              <span className="leading-tight">
                <span className="block font-serif-cn text-2xl font-bold tracking-wide sm:text-[30px]">
                  {site.name}
                </span>
                {site.englishName ? (
                  <span className="mt-1 block text-[11px] font-semibold tracking-[0.14em] text-ink/70">
                    {site.englishName}
                  </span>
                ) : null}
              </span>
            </Link>
            <p className="text-xs tracking-wide text-ink/55 sm:text-sm">{site.slogan}</p>
          </div>

          <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[15px] font-medium text-ink/80 sm:gap-x-8 sm:text-base lg:max-w-3xl lg:justify-end">
            <Link className="text-ink" href="/">
              首页
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat.id}
                className="shrink-0 transition-colors hover:text-bamboo"
                href={`/categories/${cat.slug}`}
              >
                {cat.name}
              </Link>
            ))}
            <Link className="shrink-0 transition-colors hover:text-bamboo" href="/activities">
              {terms.activityTitle}
            </Link>
            <Link className="shrink-0 transition-colors hover:text-bamboo" href="#about">
              {terms.profileTitle}
            </Link>
            {navPages.map((item) => (
              <Link
                key={item.id}
                className="hidden shrink-0 transition-colors hover:text-bamboo sm:inline"
                href={`/pages/${item.slug}`}
              >
                {item.title}
              </Link>
            ))}
            <Link className="shrink-0 transition-colors hover:text-bamboo" href="/member">
              会员中心
            </Link>
            <Link className="shrink-0 transition-colors hover:text-bamboo" href="#contact">
              联系我们
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Feature headline + tagged links */}
        <section className="mx-auto w-full max-w-6xl px-5 pt-9 sm:px-8">
          <div className="flex items-start justify-between gap-4">
            <span className="hidden w-20 sm:block" aria-hidden />
            <div className="min-w-0 flex-1 text-center">
              <p className="text-xs font-medium tracking-[0.28em] text-ink/45">
                特别呈现{featured?.categoryName ? ` · ${featured.categoryName}` : ""}
              </p>
              {featured ? (
                <Link href={`/posts/${featured.slug}`} className="group inline-block">
                  <h1 className="mt-3 font-serif-cn text-3xl leading-snug font-bold text-cinnabar transition-opacity group-hover:opacity-80 sm:text-[44px] sm:leading-tight">
                    {featured.title}
                  </h1>
                </Link>
              ) : (
                <h1 className="mt-3 font-serif-cn text-3xl leading-snug font-bold text-cinnabar sm:text-[44px]">
                  {site.slogan}
                </h1>
              )}
            </div>
            <Link
              href="/posts"
              className="mt-1 hidden w-20 shrink-0 text-right text-sm text-ink/65 transition-colors hover:text-ink sm:block"
            >
              查看全部 ›
            </Link>
          </div>

          {featuredLinks.length > 0 ? (
            <div className="mt-7 grid gap-x-10 sm:grid-cols-2">
              {featuredLinks.map((item) => (
                <Link
                  key={item.id}
                  href={`/posts/${item.slug}`}
                  className="flex min-w-0 items-center gap-2 border-b border-dashed border-ink/20 py-3 text-sm transition-colors hover:text-cinnabar sm:text-base"
                >
                  <span className="shrink-0 font-medium text-cinnabar">
                    【{item.categoryName ?? "公告"}】
                  </span>
                  <span className="truncate">{item.title}</span>
                </Link>
              ))}
            </div>
          ) : null}

          {/* Two full-width feature strips */}
          <div className="mt-7 space-y-4">
            <div className="flex flex-col items-center justify-between gap-4 rounded-lg bg-bamboo/10 px-6 py-6 text-center sm:flex-row sm:px-10 sm:text-left">
              <div>
                <p className="font-serif-cn text-xl font-bold text-ink sm:text-2xl">
                  申请入会通道已开放，欢迎在线办理
                </p>
                <p className="mt-1.5 text-sm text-ink/60">
                  {terms.memberServiceDescription}
                </p>
              </div>
              <Link
                href="/member/apply"
                className="inline-flex h-10 shrink-0 items-center rounded-full bg-ink px-6 text-sm font-medium text-paper transition-colors hover:bg-ink/90"
              >
                了解更多 ▸
              </Link>
            </div>

            <div className="flex flex-col items-center justify-between gap-4 rounded-lg bg-ink/5 px-6 py-6 text-center sm:flex-row sm:px-10 sm:text-left">
              <div>
                <p className="font-serif-cn text-xl font-bold text-ink sm:text-2xl">
                  {highlightActivity ? highlightActivity.title : `${terms.activityTitle}正在筹备中`}
                </p>
                <p className="mt-1.5 text-sm text-ink/60">
                  {highlightActivity
                    ? `${highlightActivity.location ? `${highlightActivity.location} · ` : ""}${highlightActivity.startAt ? highlightActivity.startAt.toLocaleDateString("zh-CN", { timeZone: "Asia/Shanghai", year: "numeric", month: "long", day: "numeric" }) : "时间待定"}`
                    : `关注${terms.activityTitle}栏目，第一时间获取活动通知。`}
                </p>
              </div>
              <Link
                href={highlightActivity ? `/activities/${highlightActivity.slug}` : "/activities"}
                className="inline-flex h-10 shrink-0 items-center rounded-full bg-ink px-6 text-sm font-medium text-paper transition-colors hover:bg-ink/90"
              >
                {highlightActivity ? "了解详情 ▸" : "查看全部 ▸"}
              </Link>
            </div>
          </div>
        </section>

        {/* Module bands with vertical rail labels */}
        <div className="mx-auto w-full max-w-6xl space-y-6 px-5 py-10 sm:px-8">
          <ModuleBand railLabel={`${terms.shortName}资讯`} columns={mainColumns} />
          <ModuleBand railLabel="会员服务" columns={serviceColumns} />
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-ink text-paper/75">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-10 sm:grid-cols-2 sm:px-8 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <div className="flex items-center gap-2.5">
              <BrandMark size={34} />
              <span className="font-serif-cn text-lg font-bold text-paper">{site.name}</span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-paper/55">{site.slogan}</p>
          </div>
          <div>
            <p className="text-sm font-semibold text-paper">快速导航</p>
            <ul className="mt-3 space-y-1.5 text-xs">
              <li>
                <Link className="hover:text-paper" href="/">
                  首页
                </Link>
              </li>
              {categories.map((cat) => (
                <li key={cat.id}>
                  <Link className="hover:text-paper" href={`/categories/${cat.slug}`}>
                    {cat.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link className="hover:text-paper" href="/activities">
                  {terms.activityTitle}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-paper">会员服务</p>
            <ul className="mt-3 space-y-1.5 text-xs">
              <li>
                <Link className="hover:text-paper" href="/member/apply">
                  申请入会
                </Link>
              </li>
              <li>
                <Link className="hover:text-paper" href="/member">
                  会员中心
                </Link>
              </li>
              <li>
                <Link className="hover:text-paper" href="/member/orders">
                  会费订单
                </Link>
              </li>
              {directory.enabled ? (
                <li>
                  <Link className="hover:text-paper" href="/members">
                    会员名录
                  </Link>
                </li>
              ) : null}
              <li>
                <Link className="hover:text-paper" href="/login">
                  管理员登录
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-paper">联系我们</p>
            <ul className="mt-3 space-y-1.5 text-xs">
              <li>{site.address}</li>
              <li>
                <a className="hover:text-paper" href={`mailto:${site.email}`}>
                  {site.email}
                </a>
              </li>
              <li>
                <a className="hover:text-paper" href={`tel:${site.phone}`}>
                  {site.phone}
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-5 py-4 text-xs text-paper/50 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <span>
              © {new Date().getFullYear()} {site.name} 版权所有
              {site.icp ? ` · ${site.icp}` : " · ICP 备案号待配置"}
            </span>
            <span>技术支持：青简 Qingjian 开源 CMS</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
