/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

import { asc } from "@qingjian/core";

import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { deleteCategoryAction } from "@/lib/admin/content-actions";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { getOrgTerm } from "@/lib/site";
import { category } from "@qingjian/core";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "栏目管理 · 青简管理后台" };

export default async function AdminCategoriesPage() {
  await requireAdmin("content.manage");
  const orgTerm = await getOrgTerm();
  const rows = await getDb()
    .select()
    .from(category)
    .orderBy(asc(category.sortOrder), asc(category.name));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-cn text-2xl font-bold">栏目</h1>
          <p className="mt-1 text-sm text-ink/60">共 {rows.length} 个栏目，用于组织文章与公告。</p>
        </div>
        <Link
          href="/admin/categories/new"
          className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
        >
          新建栏目
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-ink/20 bg-white/40 p-10 text-center text-sm text-ink/60">
          还没有栏目。常见的栏目有：通知公告、{orgTerm}动态、活动资讯。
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
                  <span className="font-serif-cn text-lg font-bold">{row.name}</span>
                  <span className="rounded-full bg-ink/5 px-2 py-0.5 text-xs text-ink/55">
                    /categories/{row.slug}
                  </span>
                  {!row.isVisible ? (
                    <span className="rounded-full bg-ink/10 px-2 py-0.5 text-xs text-ink/55">
                      前台隐藏
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-ink/55">
                  排序 {row.sortOrder}
                  {row.description ? ` · ${row.description}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href={`/admin/categories/${row.id}/edit`}
                  className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-medium text-ink/80 hover:bg-ink/5"
                >
                  编辑
                </Link>
                <form action={deleteCategoryAction}>
                  <input type="hidden" name="id" value={row.id} />
                  <ConfirmSubmitButton
                    message={`确认删除栏目「${row.name}」？该栏目下的文章不会被删除，但会变为未分类；此操作不可恢复。`}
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
