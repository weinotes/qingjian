/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

import { and, asc, branch, desc, eq, ilike, member, memberType, or, sql } from "@qingjian/core";

import { MemberImportForm } from "@/components/admin/member-import-form";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "会员档案 · 青简管理后台" };

const statusLabels: Record<string, string> = {
  active: "有效",
  expired: "已过期",
  suspended: "已暂停",
  resigned: "已退会",
};

export default async function AdminMembersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; branch?: string }>;
}) {
  await requireAdmin("members.export");
  const { q, branch: branchParam } = await searchParams;
  const keyword = (q ?? "").trim();
  const db = getDb();
  const branchList = await db
    .select({ id: branch.id, name: branch.name })
    .from(branch)
    .orderBy(asc(branch.sortOrder), asc(branch.name));
  const branchId = branchList.some((item) => item.id === branchParam) ? branchParam : undefined;

  const baseQuery = db
    .select({
      id: member.id,
      memberNo: member.memberNo,
      name: member.name,
      organization: member.organization,
      email: member.email,
      phone: member.phone,
      status: member.status,
      validUntil: member.validUntil,
      hasAccount: sql<boolean>`${member.userId} is not null`,
      typeName: memberType.name,
      branchName: branch.name,
    })
    .from(member)
    .leftJoin(memberType, eq(member.memberTypeId, memberType.id))
    .leftJoin(branch, eq(member.branchId, branch.id));

  const conditions = [
    keyword
      ? or(
          ilike(member.name, `%${keyword}%`),
          ilike(member.organization, `%${keyword}%`),
          ilike(member.memberNo, `%${keyword}%`),
          ilike(member.email, `%${keyword}%`),
          ilike(member.phone, `%${keyword}%`),
        )
      : undefined,
    branchId ? eq(member.branchId, branchId) : undefined,
  ].filter(Boolean);
  const rows = await (conditions.length ? baseQuery.where(and(...conditions)) : baseQuery)
    .orderBy(asc(member.memberNo), desc(member.createdAt))
    .limit(200);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-cn text-2xl font-bold">会员档案</h1>
          <p className="mt-1 text-sm text-ink/60">
            {keyword || branchId ? `筛选得到 ${rows.length} 条结果` : `共 ${rows.length} 位会员`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <form className="flex flex-wrap items-center gap-2" action="/admin/members">
            <input
              name="q"
              defaultValue={keyword}
              placeholder="搜索姓名 / 单位 / 编号 / 联系方式"
              className="h-10 w-56 max-w-full rounded-full border border-ink/15 bg-white px-4 text-sm outline-none focus:border-bamboo"
            />
            <select
              name="branch"
              defaultValue={branchId ?? ""}
              aria-label="按分支机构筛选"
              className="h-10 rounded-full border border-ink/15 bg-white px-3 text-sm text-ink outline-none focus:border-bamboo"
            >
              <option value="">全部分支机构</option>
              {branchList.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex h-10 items-center rounded-full border border-ink/15 px-4 text-sm font-medium text-ink/80 hover:bg-ink/5"
            >
              搜索
            </button>
          </form>
          <Link
            href={`/admin/members/export${keyword ? `?q=${encodeURIComponent(keyword)}` : ""}`}
            className="inline-flex h-10 items-center rounded-full border border-ink/15 px-4 text-sm font-medium text-ink/80 hover:bg-ink/5"
          >
            导出 CSV
          </Link>
          <Link
            href="/admin/members/import-template"
            className="inline-flex h-10 items-center rounded-full border border-ink/15 px-4 text-sm font-medium text-ink/80 hover:bg-ink/5"
          >
            下载导入模板
          </Link>
        </div>
      </div>

      <details className="mt-5 rounded-2xl border border-ink/10 bg-white/60 p-4 sm:p-5">
        <summary className="cursor-pointer text-sm font-medium text-ink/80">
          批量导入 / 更新会员档案（CSV）
        </summary>
        <div className="mt-4">
          <MemberImportForm />
        </div>
      </details>

      {rows.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-ink/20 bg-white/40 p-10 text-center text-sm text-ink/60">
          {keyword
            ? "没有找到匹配的会员。"
            : "还没有会员档案。可审核入会申请自动生成，也可用上方「批量导入」迁入旧名册。"}
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex flex-col gap-3 rounded-2xl border border-ink/10 bg-white/60 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-serif-cn text-lg font-bold">{row.name}</span>
                  <span className="rounded-full bg-ink/5 px-2 py-0.5 text-xs text-ink/55">
                    {row.memberNo ?? "暂无编号"}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      row.status === "active"
                        ? "bg-bamboo/15 text-bamboo"
                        : "bg-ink/10 text-ink/60"
                    }`}
                  >
                    {statusLabels[row.status] ?? row.status}
                  </span>
                  {row.hasAccount ? null : (
                    <span className="rounded-full bg-cinnabar/10 px-2 py-0.5 text-xs font-medium text-cinnabar">
                      未绑定账号
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-ink/55">
                  {row.typeName ?? "—"} · {row.organization ?? "未填写单位"}
                  {row.validUntil
                    ? ` · 有效期至 ${row.validUntil}`
                    : " · 待缴费生效"}
                  {row.branchName ? ` · ${row.branchName}` : ""}
                  {row.email ? ` · ${row.email}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href={`/admin/members/${row.id}/edit`}
                  className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-medium text-ink/80 hover:bg-ink/5"
                >
                  编辑档案
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
