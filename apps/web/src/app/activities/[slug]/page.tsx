/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  and,
  eq,
  inArray,
  activity,
  activityRegistration,
  getActivityRegistrationFields,
  isRegistrationWindowOpen,
  media,
  member,
  renderMarkdown,
} from "@qingjian/core";

import { ActivityRegisterForm } from "@/components/activity/activity-register-form";
import { PortalFooter, PortalHeader } from "@/components/portal-chrome";
import { JsonLd } from "@/components/seo/json-ld";
import { getDb } from "@/lib/db";
import { breadcrumbJsonLd, eventJsonLd } from "@/lib/seo/json-ld";
import { absoluteUrl, buildPageMetadata, siteBaseUrl } from "@/lib/seo/metadata";
import { getSessionUser } from "@/lib/session";
import { getSiteConfig } from "@/lib/site";

export const dynamic = "force-dynamic";

const modeLabels: Record<string, string> = { offline: "线下", online: "线上", hybrid: "线上 + 线下" };
const regStatusLabels: Record<string, string> = {
  pending_payment: "待缴费（缴费确认后名额方为保留）",
  confirmed: "已报名成功",
  waitlisted: "候补中（如有人取消将按序递补）",
  attended: "已签到",
  cancelled: "报名已取消",
};

function formatTime(date: Date | null): string {
  if (!date) return "时间待定";
  return date.toLocaleString("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

async function getActivity(slug: string) {
  const rows = await getDb()
    .select({ activity: activity, coverKey: media.storageKey })
    .from(activity)
    .leftJoin(media, eq(activity.coverMediaId, media.id))
    .where(
      and(
        eq(activity.slug, slug),
        inArray(activity.status, ["published", "registration_closed", "finished"]),
      ),
    );
  const row = rows[0];
  return row ? { ...row.activity, coverKey: row.coverKey } : null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [item, site] = await Promise.all([getActivity(slug), getSiteConfig()]);
  if (!item) return { title: `未找到活动 · ${site.name}` };
  return buildPageMetadata({
    site,
    title: `${item.title} · ${site.name}`,
    description: item.summary ?? `${site.name}活动：${item.title}`,
    path: `/activities/${item.slug}`,
    imagePath: item.coverKey ? `/uploads/${item.coverKey}` : null,
  });
}

function todayShanghai(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
}

export default async function ActivityDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ registered?: string }>;
}) {
  const { slug } = await params;
  const { registered } = await searchParams;
  const act = await getActivity(slug);
  if (!act) notFound();

  const site = await getSiteConfig();
  const base = siteBaseUrl();
  const activityUrl = absoluteUrl(`/activities/${act.slug}`, base);
  const jsonLd = [
    eventJsonLd({
      title: act.title,
      summary: act.summary,
      url: activityUrl,
      siteName: site.name,
      logoUrl: absoluteUrl("/icons/icon-512.png", base),
      coverUrl: act.coverKey ? absoluteUrl(`/uploads/${act.coverKey}`, base) : null,
      mode: act.mode,
      location: act.location,
      startAt: act.startAt,
      endAt: act.endAt,
      registrationStartAt: act.registrationStartAt,
      registrationEndAt: act.registrationEndAt,
      feeAmount: act.feeAmount,
      status: act.status,
    }),
    breadcrumbJsonLd([
      { name: "首页", url: `${base}/` },
      { name: "学术活动", url: `${base}/activities` },
      { name: act.title, url: activityUrl },
    ]),
  ];

  const db = getDb();
  const user = await getSessionUser();
  const now = new Date();
  const open = isRegistrationWindowOpen({
    status: act.status,
    registrationStartAt: act.registrationStartAt,
    registrationEndAt: act.registrationEndAt,
    now,
  });

  let existing: typeof activityRegistration.$inferSelect | null = null;
  let memberRecord: typeof member.$inferSelect | null = null;
  if (user) {
    const [regRows, memberRows] = await Promise.all([
      db
        .select()
        .from(activityRegistration)
        .where(
          and(eq(activityRegistration.activityId, act.id), eq(activityRegistration.userId, user.id)),
        ),
      db.select().from(member).where(eq(member.userId, user.id)),
    ]);
    existing = regRows[0] ?? null;
    memberRecord = memberRows[0] ?? null;
  }

  const memberActive = Boolean(
    memberRecord &&
      memberRecord.status === "active" &&
      memberRecord.validUntil &&
      memberRecord.validUntil >= todayShanghai(),
  );
  const alreadyRegistered = existing && existing.status !== "cancelled" ? existing : null;
  const registrationFields = getActivityRegistrationFields(act.formSchema);

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <PortalHeader />
      <JsonLd data={jsonLd} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-10 sm:px-8">
        <p className="text-sm">
          <Link className="text-bamboo hover:underline" href="/activities">
            ← 返回活动列表
          </Link>
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`rounded-full px-2 py-0.5 font-medium ${
              open ? "bg-bamboo/15 text-bamboo" : "bg-ink/10 text-ink/55"
            }`}
          >
            {open ? "报名中" : act.status === "finished" ? "已结束" : "报名已截止"}
          </span>
          <span className="rounded-full bg-ink/5 px-2 py-0.5 text-ink/55">
            {modeLabels[act.mode] ?? act.mode}
          </span>
          {act.memberOnly ? (
            <span className="rounded-full bg-cinnabar/10 px-2 py-0.5 text-cinnabar">仅限会员</span>
          ) : null}
        </div>
        <h1 className="mt-3 font-serif-cn text-3xl leading-snug font-bold sm:text-4xl">
          {act.title}
        </h1>
        <dl className="mt-4 grid gap-1.5 text-sm text-ink/70">
          <div>
            <dt className="inline text-ink/50">时间：</dt>
            <dd className="inline">
              {formatTime(act.startAt)}
              {act.endAt ? ` 至 ${formatTime(act.endAt)}` : ""}
            </dd>
          </div>
          {act.location ? (
            <div>
              <dt className="inline text-ink/50">地点：</dt>
              <dd className="inline">{act.location}</dd>
            </div>
          ) : null}
          <div>
            <dt className="inline text-ink/50">名额：</dt>
            <dd className="inline">
              {act.capacity ? `限额 ${act.capacity} 人` : "不限名额"}
              {act.waitlistEnabled ? "（满额开启候补）" : ""}
            </dd>
          </div>
        </dl>

        {act.coverKey ? (
          <div className="mt-5 overflow-hidden rounded-2xl border border-ink/10 bg-white/40">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/uploads/${act.coverKey}`}
              alt={act.title}
              loading="lazy"
              decoding="async"
              className="max-h-96 w-full object-cover"
            />
          </div>
        ) : null}

        {registered ? (
          <p className="mt-5 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">
            {registered === "waitlisted"
              ? "报名信息已提交，当前进入候补名单。"
              : registered === "pending_payment"
                ? "报名信息已提交，请前往订单页完成缴费以保留名额。"
                : "报名成功！"}
          </p>
        ) : null}

        {act.summary ? (
          <p className="mt-5 border-l-2 border-cinnabar/60 pl-4 text-base leading-relaxed text-ink/65">
            {act.summary}
          </p>
        ) : null}
        {act.content ? (
          <div
            className="rich-text mt-5"
            dangerouslySetInnerHTML={{ __html: renderMarkdown(act.content) }}
          />
        ) : null}

        <section className="mt-8 rounded-2xl border border-ink/10 bg-white/60 p-6">
          <h2 className="font-serif-cn text-lg font-bold">报名</h2>
          {act.feeAmount > 0 ? (
            <p className="mt-2 rounded-xl bg-bamboo/10 px-3 py-2 text-xs text-bamboo">
              本活动收取报名费 ¥{(act.feeAmount / 100).toFixed(2)}：提交报名后将生成缴费订单，请在订单页完成对公转账，财务核销后名额方为保留。
            </p>
          ) : null}
          {alreadyRegistered ? (
            <div className="mt-3 text-sm">
              <p className="font-medium text-bamboo">
                您已报名：{regStatusLabels[alreadyRegistered.status] ?? alreadyRegistered.status}
              </p>
              <p className="mt-1 text-ink/60">
                报名人：
                {((alreadyRegistered.formData ?? {}) as Record<string, string>).name ?? user?.name}
              </p>
              {alreadyRegistered.status === "pending_payment" ? (
                <p className="mt-2">
                  <Link
                    className="font-medium text-bamboo hover:underline"
                    href="/member/orders"
                  >
                    前往我的订单完成缴费 →
                  </Link>
                </p>
              ) : null}
            </div>
          ) : !open ? (
            <p className="mt-3 text-sm text-ink/65">
              {act.status === "finished"
                ? "活动已结束。"
                : act.status === "registration_closed"
                  ? "报名已截止。"
                  : act.registrationStartAt && now < act.registrationStartAt
                    ? `报名将于 ${formatTime(act.registrationStartAt)} 开始。`
                    : "报名已截止。"}
            </p>
          ) : !user ? (
            <div className="mt-3 text-sm text-ink/70">
              <p>
                {act.memberOnly ? "该活动仅限有效会员报名。" : "请先登录后报名。"}
              </p>
              <Link
                href="/login"
                className="mt-3 inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
              >
                登录后报名
              </Link>
              <p className="mt-2 text-xs text-ink/50">
                还没有账号？
                <Link className="ml-1 text-bamboo hover:underline" href="/register">
                  注册
                </Link>
              </p>
            </div>
          ) : act.memberOnly && !memberActive ? (
            <p className="mt-3 text-sm text-ink/70">
              该活动仅限有效会员报名，您当前不是有效会员或会费已过期。
              <Link className="ml-1 font-medium text-bamboo hover:underline" href="/member">
                前往会员中心
              </Link>
            </p>
          ) : (
            <div className="mt-4">
              <ActivityRegisterForm
                activityId={act.id}
                fields={registrationFields}
                defaults={{
                  name: memberRecord?.name ?? user.name,
                  phone: memberRecord?.phone ?? "",
                  organization: memberRecord?.organization ?? "",
                }}
              />
            </div>
          )}
        </section>
      </main>
      <PortalFooter />
    </div>
  );
}
