/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";

import { eq, member, memberType } from "@qingjian/core";

import { PortalFooter, PortalHeader } from "@/components/portal-chrome";
import { getDb } from "@/lib/db";
import { verifyCardToken } from "@/lib/member/card-token";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "会员身份核验 · 青简",
  robots: { index: false, follow: false },
};

const statusLabels: Record<string, string> = {
  active: "有效",
  expired: "已过期",
  suspended: "已暂停",
  resigned: "已退会",
};

function todayShanghai(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
}

export default async function VerifyCardPage({
  searchParams,
}: {
  searchParams: Promise<{ m?: string; t?: string }>;
}) {
  const { m, t } = await searchParams;
  const memberId = typeof m === "string" ? m : "";
  const token = typeof t === "string" ? t : "";
  const tokenValid = verifyCardToken(memberId, token);

  let card: {
    name: string;
    memberNo: string | null;
    status: string;
    validUntil: string | null;
    typeName: string | null;
  } | null = null;

  if (tokenValid) {
    const rows = await getDb()
      .select({
        name: member.name,
        memberNo: member.memberNo,
        status: member.status,
        validUntil: member.validUntil,
        typeName: memberType.name,
      })
      .from(member)
      .leftJoin(memberType, eq(member.memberTypeId, memberType.id))
      .where(eq(member.id, memberId));
    card = rows[0] ?? null;
  }

  const today = todayShanghai();
  const valid =
    card !== null &&
    card.status === "active" &&
    card.validUntil !== null &&
    card.validUntil >= today;

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <PortalHeader />
      <main className="mx-auto w-full max-w-xl flex-1 px-5 py-10 sm:px-8">
        <h1 className="font-serif-cn text-2xl font-bold">会员身份核验</h1>
        {!card ? (
          <div className="mt-6 rounded-2xl border border-cinnabar/30 bg-cinnabar/5 p-6 text-sm text-cinnabar">
            <p className="font-semibold">无效的核验二维码</p>
            <p className="mt-1.5 text-ink/65">
              链接已损坏或签名校验失败，请让会员重新打开电子会员卡出示最新二维码。
            </p>
          </div>
        ) : (
          <div className="mt-6 rounded-2xl border border-ink/10 bg-white/75 p-6">
            <p
              className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold ${
                valid ? "bg-bamboo/15 text-bamboo" : "bg-ink/10 text-ink/60"
              }`}
            >
              {valid ? "有效会员" : `非有效会员 · ${statusLabels[card.status] ?? card.status}`}
            </p>
            <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-ink/50">姓名</dt>
                <dd className="mt-0.5 font-semibold text-ink">{card.name}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink/50">会员编号</dt>
                <dd className="mt-0.5 font-semibold text-ink">{card.memberNo ?? "尚未分配"}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink/50">会员类别</dt>
                <dd className="mt-0.5 text-ink/80">{card.typeName ?? "会员"}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink/50">有效期至</dt>
                <dd className="mt-0.5 text-ink/80">{card.validUntil ?? "待缴费"}</dd>
              </div>
            </dl>
            <p className="mt-5 text-xs leading-relaxed text-ink/50">
              核验结果以系统当前会员状态为准，不展示联系方式。如对身份有疑问请联系秘书处。
            </p>
          </div>
        )}
      </main>
      <PortalFooter />
    </div>
  );
}
