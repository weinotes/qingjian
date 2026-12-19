/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

import { asc, formatFenAsYuan } from "@qingjian/core";

import { deleteMemberTypeAction } from "@/lib/member/actions";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { memberType } from "@qingjian/core";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "会员类型 · 青简管理后台" };

export default async function AdminMemberTypesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin("members.edit");
  const { error } = await searchParams;
  const rows = await getDb()
    .select()
    .from(memberType)
    .orderBy(asc(memberType.sortOrder), asc(memberType.name));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-cn text-2xl font-bold">会员类型</h1>
          <p className="mt-1 text-sm text-ink/60">定义会费标准、有效期与入会条件。</p>
        </div>
        <Link
          href="/admin/member-types/new"
          className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
        >
          新建会员类型
        </Link>
      </div>

      {error === "in_use" ? (
        <p className="mt-4 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar">
          该会员类型已有会员或申请记录，不能删除，可改为停用。
        </p>
      ) : null}

      {rows.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-ink/20 bg-white/40 p-10 text-center text-sm text-ink/60">
          还没有会员类型。先创建「普通会员」「学生会员」等类型，前台才能提交入会申请。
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
                    {row.code}
                  </span>
                  {!row.isActive ? (
                    <span className="rounded-full bg-ink/10 px-2 py-0.5 text-xs text-ink/55">
                      停用
                    </span>
                  ) : null}
                  {row.requiresApproval ? (
                    <span className="rounded-full bg-bamboo/10 px-2 py-0.5 text-xs text-bamboo">
                      需审核
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-ink/55">
                  会费 ¥{formatFenAsYuan(row.feeAmount)} · 有效期 {row.durationMonths} 个月 · 排序{" "}
                  {row.sortOrder}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href={`/admin/member-types/${row.id}/edit`}
                  className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-medium text-ink/80 hover:bg-ink/5"
                >
                  编辑
                </Link>
                <form action={deleteMemberTypeAction}>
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
