/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

import { asc, banner, eq, media } from "@qingjian/core";

import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { deleteBannerAction } from "@/lib/admin/banner-actions";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "首页横幅宣传图 · 青简管理后台" };

export default async function AdminBannersPage() {
  await requireAdmin("content.manage");
  const rows = await getDb()
    .select({ banner, coverKey: media.storageKey })
    .from(banner)
    .leftJoin(media, eq(banner.imageMediaId, media.id))
    .orderBy(asc(banner.sortOrder), asc(banner.createdAt));

  return (
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-cn text-2xl font-bold">首页横幅宣传图</h1>
          <p className="mt-1 text-sm text-ink/60">
            配置门户首页轮播位的宣传图片与专题推广内容；启用后按排序展示，未配置时首页自动使用最新文章。
          </p>
        </div>
        <Link
          href="/admin/banners/new"
          className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
        >
          新建宣传图
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-ink/20 bg-white/40 p-10 text-center text-sm text-ink/60">
          还没有宣传图。先在「媒体库」上传横版图片，再点击右上角新建。
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {rows.map(({ banner: item, coverKey }) => (
            <li
              key={item.id}
              className="flex flex-col gap-4 rounded-2xl border border-ink/10 bg-white/60 p-4 sm:flex-row sm:items-center"
            >
              <div className="h-28 w-full shrink-0 overflow-hidden rounded-xl border border-ink/10 bg-paper/60 sm:w-44">
                {coverKey ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/uploads/${coverKey}`}
                    alt={item.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-ink/40">
                    图片已删除
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-serif-cn text-lg font-bold">{item.title}</span>
                  {item.isActive ? (
                    <span className="rounded-full bg-bamboo/15 px-2 py-0.5 text-xs font-medium text-bamboo">
                      展示中
                    </span>
                  ) : (
                    <span className="rounded-full bg-ink/10 px-2 py-0.5 text-xs text-ink/55">
                      已停用
                    </span>
                  )}
                  <span className="text-xs text-ink/50">排序 {item.sortOrder}</span>
                </div>
                {item.subtitle ? <p className="mt-1 text-xs text-ink/55">{item.subtitle}</p> : null}
                {item.linkUrl ? (
                  <p className="mt-1 break-all text-xs text-ink/45">链接：{item.linkUrl}</p>
                ) : null}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href={`/admin/banners/${item.id}/edit`}
                  className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-medium text-ink/80 hover:bg-ink/5"
                >
                  编辑
                </Link>
                <form action={deleteBannerAction}>
                  <input type="hidden" name="id" value={item.id} />
                  <ConfirmSubmitButton
                    message={`确认删除宣传图「${item.title}」？删除后首页轮播位不再展示该内容。`}
                    className="rounded-full border border-cinnabar/30 px-3 py-1.5 text-xs font-medium text-cinnabar hover:bg-cinnabar/10"
                  >
                    删除
                  </ConfirmSubmitButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
