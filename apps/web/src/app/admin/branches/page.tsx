/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

import { asc, branch, count, eq, member } from "@qingjian/core";

import { deleteBranchAction } from "@/lib/admin/branch-actions";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "分支机构 · 青简管理后台" };

export default async function AdminBranchesPage() {
  await requireAdmin("members.edit");
  const rows = await getDb()
    .select({
      branch,
      memberCount: count(member.id),
    })
    .from(branch)
    .leftJoin(member, eq(member.branchId, branch.id))
    .groupBy(branch.id)
    .orderBy(asc(branch.sortOrder), asc(branch.name));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-cn text-2xl font-bold">分支机构 / 专业委员会</h1>
          <p className="mt-1 text-sm text-ink/60">
            维护分支机构或专业委员会名录，并在会员档案中为会员指定所属机构；删除机构不会删除会员，仅解除归属。
          </p>
        </div>
        <Link
          href="/admin/branches/new"
          className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
        >
          新建机构
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-ink/20 bg-white/40 p-10 text-center text-sm text-ink/60">
          还没有分支机构。点击「新建机构」添加，例如各专业委员会或地方联络处。
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {rows.map(({ branch: item, memberCount }) => (
            <li
              key={item.id}
              className="flex flex-col gap-3 rounded-2xl border border-ink/10 bg-white/60 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-serif-cn text-lg font-bold">{item.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      item.isActive ? "bg-bamboo/15 text-bamboo" : "bg-ink/10 text-ink/55"
                    }`}
                  >
                    {item.isActive ? "启用" : "停用"}
                  </span>
                  <span className="rounded-full bg-ink/5 px-2 py-0.5 text-xs text-ink/55">
                    会员 {memberCount} 人
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink/55">
                  {item.slug}
                  {item.description ? ` · ${item.description}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href={`/admin/members?branch=${item.id}`}
                  className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-medium text-ink/80 hover:bg-ink/5"
                >
                  查看会员
                </Link>
                <Link
                  href={`/admin/branches/${item.id}/edit`}
                  className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-medium text-ink/80 hover:bg-ink/5"
                >
                  编辑
                </Link>
                <form action={deleteBranchAction}>
                  <input type="hidden" name="id" value={item.id} />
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
