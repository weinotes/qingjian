/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import Link from "next/link";

import { asc, category, eq, getOrgPreset } from "@qingjian/core";
import { BrandMark } from "@qingjian/ui";

import { PortalNav, type PortalNavItem } from "@/components/portal-nav";
import { getDb } from "@/lib/db";
import { getDirectorySettings, getSiteConfig } from "@/lib/site";

export async function PortalHeader() {
  const [site, categories] = await Promise.all([
    getSiteConfig(),
    getDb()
      .select({ id: category.id, name: category.name, slug: category.slug })
      .from(category)
      .where(eq(category.isVisible, true))
      .orderBy(asc(category.sortOrder), asc(category.name))
      .limit(10),
  ]);
  const preset = getOrgPreset(site.type);
  const categoryItems: PortalNavItem[] =
    categories.length > 0
      ? categories.map((item) => ({ href: `/categories/${item.slug}`, label: item.name }))
      : [{ href: "/posts", label: "文章公告" }];
  const items: PortalNavItem[] = [
    { href: "/", label: "首页" },
    { href: "/pages", label: preset.terms.profileTitle },
    ...categoryItems,
    { href: "/works", label: "会员作品" },
    { href: "/activities", label: preset.terms.activityTitle },
    { href: "/papers", label: "征文投稿" },
    { href: "/elections", label: "换届选举" },
    { href: "/member", label: "会员服务" },
  ];

  return (
    <header className="border-b border-ink/10 bg-white">
      {/* 顶部工具条 */}
      <div className="bg-ink text-paper/70">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-2 text-xs sm:px-8">
          <span className="hidden items-center gap-3 tracking-wide sm:inline-flex">
            <span>欢迎访问{site.name}官方网站</span>
            {site.phone ? <span className="text-paper/45">电话：{site.phone}</span> : null}
            {site.email ? <span className="text-paper/45">邮箱：{site.email}</span> : null}
          </span>
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link className="transition-colors hover:text-paper" href="/search">
              站内搜索
            </Link>
            <Link className="transition-colors hover:text-paper" href="/member">
              会员中心
            </Link>
            <Link className="transition-colors hover:text-paper" href="/member/apply">
              入会申请
            </Link>
            <Link className="transition-colors hover:text-paper" href="/login">
              登录
            </Link>
          </span>
        </div>
      </div>

      {/* 标识区：徽标 + 中英文名称 + 标语/联系方式 */}
      <div className="border-b border-ink/10 bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <Link href="/" className="flex items-center gap-3.5">
            <BrandMark size={56} />
            <span className="leading-tight">
              <span className="block font-serif-cn text-2xl font-bold tracking-wide sm:text-[30px]">
                {site.name}
              </span>
              {site.englishName ? (
                <span className="mt-1 block text-[11px] font-medium tracking-[0.16em] text-bamboo/90">
                  {site.englishName}
                </span>
              ) : null}
            </span>
          </Link>
          <div className="hidden max-w-sm text-right md:block">
            <p className="font-serif-cn text-base font-semibold tracking-wide text-bamboo">
              {site.slogan}
            </p>
            {site.description ? (
              <p className="mt-1 line-clamp-1 text-xs text-ink/50">{site.description}</p>
            ) : null}
          </div>
        </div>
      </div>

      {/* 主导航（浅色官方风格） + 搜索 */}
      <div className="bg-white">
        <div className="mx-auto flex w-full max-w-6xl min-w-0 items-center justify-between gap-4 overflow-hidden px-5 sm:px-8">
          <PortalNav items={items} variant="light" />
          <form action="/search" className="hidden shrink-0 items-center gap-2 py-2 lg:flex">
            <div className="flex h-9 items-center rounded-full border border-ink/15 bg-paper/60 pl-3.5 pr-1 focus-within:border-bamboo/60">
              <input
                name="q"
                placeholder="搜索文章、公告、活动…"
                aria-label="站内搜索"
                className="h-8 w-44 bg-transparent text-xs text-ink outline-none placeholder:text-ink/40"
              />
              <button
                type="submit"
                aria-label="搜索"
                className="flex h-7 w-7 items-center justify-center rounded-full text-bamboo transition-colors hover:bg-bamboo/10"
              >
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
                  <circle cx="9" cy="9" r="5.5" />
                  <path d="M13.5 13.5 17 17" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          </form>
        </div>
      </div>
    </header>
  );
}

export async function PortalFooter() {
  const [site, directory] = await Promise.all([getSiteConfig(), getDirectorySettings()]);
  const preset = getOrgPreset(site.type);
  const hasContact = Boolean(site.address || site.email || site.phone);
  return (
    <footer className="bg-ink text-paper/70">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-10 sm:grid-cols-2 sm:px-8 lg:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-3">
            <BrandMark size={40} />
            <span className="leading-tight">
              <span className="block font-serif-cn text-lg font-bold tracking-wide text-paper">
                {site.name}
              </span>
              {site.englishName ? (
                <span className="mt-0.5 block text-[10px] tracking-[0.14em] text-paper/50">
                  {site.englishName}
                </span>
              ) : null}
            </span>
          </div>
          {site.description ? (
            <p className="mt-4 text-xs leading-relaxed text-paper/55">{site.description}</p>
          ) : null}
        </div>

        <div>
          <p className="font-serif-cn text-sm font-semibold text-paper">快速导航</p>
          <ul className="mt-3 space-y-1.5 text-xs">
            <li>
              <Link className="transition-colors hover:text-paper" href="/">
                首页
              </Link>
            </li>
            <li>
              <Link className="transition-colors hover:text-paper" href="/pages">
                {preset.terms.profileTitle}
              </Link>
            </li>
            <li>
              <Link className="transition-colors hover:text-paper" href="/posts">
                文章公告
              </Link>
            </li>
            <li>
              <Link className="transition-colors hover:text-paper" href="/works">
                会员作品
              </Link>
            </li>
            <li>
              <Link className="transition-colors hover:text-paper" href="/papers">
                征文投稿
              </Link>
            </li>
            <li>
              <Link className="transition-colors hover:text-paper" href="/elections">
                换届选举
              </Link>
            </li>
            <li>
              <Link className="transition-colors hover:text-paper" href="/activities">
                {preset.terms.activityTitle}
              </Link>
            </li>
            {directory.enabled ? (
              <li>
                <Link className="transition-colors hover:text-paper" href="/members">
                  会员名录
                </Link>
              </li>
            ) : null}
            <li>
              <Link className="transition-colors hover:text-paper" href="/member">
                会员中心
              </Link>
            </li>
            <li>
              <Link className="transition-colors hover:text-paper" href="/member/apply">
                入会申请
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="font-serif-cn text-sm font-semibold text-paper">联系我们</p>
          <ul className="mt-3 space-y-1.5 text-xs">
            {hasContact ? (
              <>
                {site.address ? <li>地址：{site.address}</li> : null}
                {site.phone ? <li>电话：{site.phone}</li> : null}
                {site.email ? (
                  <li>
                    邮箱：
                    <a className="transition-colors hover:text-paper" href={`mailto:${site.email}`}>
                      {site.email}
                    </a>
                  </li>
                ) : null}
              </>
            ) : (
              <li className="text-paper/45">联系方式待补充，请联系秘书处获取。</li>
            )}
          </ul>
        </div>
      </div>

      <div className="border-t border-paper/10">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-5 py-4 text-xs text-paper/50 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span>
            © {new Date().getFullYear()} {site.name} 版权所有
            {site.icp ? ` · ${site.icp}` : ""}
          </span>
          <span>
            技术支持：青简 Qingjian 开源 CMS ·{" "}
            <Link className="transition-colors hover:text-paper" href="/login">
              管理后台
            </Link>{" "}
            ·{" "}
            <a className="transition-colors hover:text-paper" href="/feed.xml">
              RSS
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}

export function formatDate(value: Date | null | undefined): string {
  if (!value) return "";
  return value.toLocaleDateString("zh-CN", { year: "numeric", month: "long", day: "numeric" });
}
