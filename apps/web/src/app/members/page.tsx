/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { and, asc, eq, gte, isNotNull, member, memberType } from "@qingjian/core";

import { PortalFooter, PortalHeader } from "@/components/portal-chrome";
import { getDb } from "@/lib/db";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { getDirectorySettings, getSiteConfig } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteConfig();
  return buildPageMetadata({
    site,
    title: `会员名录 · ${site.name}`,
    description: `${site.name}有效会员名录（仅展示姓名、工作单位、职称与会员类别）。`,
    path: "/members",
  });
}

function todayShanghai(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
}

export default async function MemberDirectoryPage() {
  const directory = await getDirectorySettings();
  if (!directory.enabled) notFound();

  const [rows, site] = await Promise.all([
    getDb()
      .select({
        name: member.name,
        organization: member.organization,
        title: member.title,
        typeName: memberType.name,
      })
      .from(member)
      .leftJoin(memberType, eq(member.memberTypeId, memberType.id))
      .where(
        and(
          eq(member.status, "active"),
          isNotNull(member.validUntil),
          gte(member.validUntil, todayShanghai()),
        ),
      )
      .orderBy(asc(member.memberNo)),
    getSiteConfig(),
  ]);

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <PortalHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-8">
        <h1 className="font-serif-cn text-3xl font-bold">会员名录</h1>
        <p className="mt-2 text-sm text-ink/60">
          {site.name}有效会员名单（仅展示姓名、工作单位、职称与会员类别，不含联系方式）。
        </p>

        {rows.length === 0 ? (
          <p className="mt-10 rounded-2xl border border-dashed border-ink/20 p-10 text-center text-sm text-ink/60">
            暂无有效会员。
          </p>
        ) : (
          <div className="mt-8 overflow-hidden rounded-2xl border border-ink/10 bg-white/60">
            <table className="w-full text-left text-sm">
              <thead className="bg-paper/70 text-xs text-ink/55">
                <tr>
                  <th className="px-4 py-2.5 font-medium">姓名</th>
                  <th className="px-4 py-2.5 font-medium">工作单位</th>
                  <th className="hidden px-4 py-2.5 font-medium sm:table-cell">职称 / 职务</th>
                  <th className="px-4 py-2.5 font-medium">会员类别</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/5">
                {rows.map((row, index) => (
                  <tr key={`${row.name}-${index}`}>
                    <td className="px-4 py-2.5 font-medium text-ink">{row.name}</td>
                    <td className="px-4 py-2.5 text-ink/70">{row.organization ?? "—"}</td>
                    <td className="hidden px-4 py-2.5 text-ink/70 sm:table-cell">{row.title ?? "—"}</td>
                    <td className="px-4 py-2.5 text-ink/70">{row.typeName ?? "会员"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
      <PortalFooter />
    </div>
  );
}
