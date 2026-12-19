/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

import { desc, page } from "@qingjian/core";

import { deletePageAction } from "@/lib/admin/content-actions";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { getOrgTerm } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "单页管理 · 青简管理后台" };

export default async function AdminPagesPage() {
  await requireAdmin("content.manage");
  const orgTerm = await getOrgTerm();
  const rows = await getDb().select().from(page).orderBy(desc(page.updatedAt));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-cn text-2xl font-bold">单页</h1>
          <p className="mt-1 text-sm text-ink/60">
            用于{orgTerm}简介、章程、理事会名单、联系方式等固定页面，共 {rows.length} 个。
          </p>
        </div>
        <Link
          href="/admin/pages/new"
          className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
        >
          新建单页
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-ink/20 bg-white/40 p-10 text-center text-sm text-ink/60">
          还没有单页。建议先创建「{orgTerm}章程」「{orgTerm}简介」「联系方式」。
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex flex-col gap-3 rounded-2xl border border-ink/10 bg-white/60 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-serif-cn text-lg font-bold">{row.title}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      row.status === "published"
                        ? "bg-bamboo/15 text-bamboo"
                        : "bg-ink/10 text-ink/60"
                    }`}
                  >
                    {row.status === "published" ? "已发布" : "草稿"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink/55">/pages/{row.slug}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {row.status === "published" ? (
                  <Link
                    href={`/pages/${row.slug}`}
                    target="_blank"
                    className="rounded-full border border-ink/15 px-3 py-1.5 text-xs text-ink/75 hover:bg-ink/5"
                  >
                    查看
                  </Link>
                ) : null}
                <Link
                  href={`/admin/pages/${row.id}/edit`}
                  className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-medium text-ink/80 hover:bg-ink/5"
                >
                  编辑
                </Link>
                <form action={deletePageAction}>
                  <input type="hidden" name="id" value={row.id} />
                  <button
                    type="submit"
                    className="rounded-full border border-cinnabar/30 px-3 py-1.5 text-xs font-medium text-cinnabar hover:bg-cinnabar/10"
                  >
                    删除
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
