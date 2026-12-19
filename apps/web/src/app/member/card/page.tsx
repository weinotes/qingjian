/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import QRCode from "qrcode";

import { eq, member, memberType } from "@qingjian/core";

import { PrintButton } from "@/components/member/print-button";
import { getDb } from "@/lib/db";
import { cardVerifyUrl } from "@/lib/member/card-token";
import { publicBaseUrl } from "@/lib/payments/channels";
import { requireUser } from "@/lib/session";
import { getSiteConfig } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "电子会员卡 · 青简会员中心" };

const statusLabels: Record<string, string> = {
  active: "有效",
  expired: "已过期",
  suspended: "已暂停",
  resigned: "已退会",
};

export default async function MemberCardPage() {
  const user = await requireUser();
  const db = getDb();
  const rows = await db
    .select({ member, typeName: memberType.name })
    .from(member)
    .leftJoin(memberType, eq(member.memberTypeId, memberType.id))
    .where(eq(member.userId, user.id));
  const record = rows[0];
  if (!record) redirect("/member");
  const site = await getSiteConfig();

  const card = record.member;
  const active =
    card.status === "active" && card.validUntil !== null && card.validUntil >= todayShanghai();
  const qrPayload = cardVerifyUrl(
    card.id,
    process.env.PUBLIC_BASE_URL?.trim() || publicBaseUrl(),
  );
  const qrSvg = await QRCode.toString(qrPayload, {
    type: "svg",
    margin: 1,
    width: 180,
    errorCorrectionLevel: "M",
  });

  return (
    <div className="max-w-2xl">
      <h1 className="font-serif-cn text-2xl font-bold">电子会员卡</h1>
      <p className="mt-1.5 text-sm text-ink/60">向工作人员出示此卡，或由工作人员扫描二维码打开核验页确认会员身份。</p>

      <div className="mt-6 overflow-hidden rounded-3xl border border-ink/10 bg-white shadow-sm">
        <div className="flex items-start justify-between gap-4 bg-ink px-6 py-5 text-paper">
          <div>
            <p className="font-serif-cn text-lg font-bold tracking-wide">{site.name}</p>
            <p className="mt-0.5 text-[10px] tracking-[0.14em] text-paper/70">{site.englishName}</p>
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
              active ? "bg-bamboo text-paper" : "bg-paper/20 text-paper"
            }`}
          >
            {active ? "有效会员" : (statusLabels[card.status] ?? card.status)}
          </span>
        </div>
        <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
          <dl className="grid flex-1 grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <div>
              <dt className="text-xs text-ink/50">姓名</dt>
              <dd className="mt-0.5 font-serif-cn text-lg font-bold">{card.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink/50">会员编号</dt>
              <dd className="mt-0.5 font-semibold">{card.memberNo ?? "尚未分配"}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink/50">会员类型</dt>
              <dd className="mt-0.5 font-semibold">{record.typeName ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink/50">有效期至</dt>
              <dd className="mt-0.5 font-semibold">{card.validUntil ?? "待缴纳会费"}</dd>
            </div>
          </dl>
          <div
            className="mx-auto w-[180px] shrink-0 rounded-2xl border border-ink/10 bg-white p-2"
            aria-label="会员核验二维码"
            dangerouslySetInnerHTML={{ __html: qrSvg }}
          />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <PrintButton />
        <Link
          href="/member"
          className="inline-flex h-10 items-center rounded-full border border-ink/15 px-5 text-sm font-medium text-ink/80 hover:bg-ink/5"
        >
          返回会员中心
        </Link>
      </div>
      {!active ? (
        <p className="mt-4 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar">
          当前会员资格未生效或已过期，请前往
          <Link className="mx-1 underline" href="/member/orders">
            会费订单
          </Link>
          完成缴费后续期。
        </p>
      ) : null}
    </div>
  );
}

function todayShanghai(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
}
