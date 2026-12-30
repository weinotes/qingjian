/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

import { asc, inArray, activity, isRegistrationWindowOpen } from "@qingjian/core";

import { PortalFooter, PortalHeader } from "@/components/portal-chrome";
import { getDb } from "@/lib/db";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { getSiteConfig } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteConfig();
  return buildPageMetadata({
    site,
    title: `学术活动 · ${site.name}`,
    description: `${site.name}的会议、年会与学术活动报名。`,
    path: "/activities",
  });
}

const modeLabels: Record<string, string> = { offline: "线下", online: "线上", hybrid: "线上 + 线下" };

function formatTime(date: Date | null): string {
  if (!date) return "";
  return date.toLocaleString("zh-CN", {
    timeZone: "Asia/Shanghai",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export default async function ActivitiesPage() {
  const rows = await getDb()
    .select()
    .from(activity)
    .where(inArray(activity.status, ["published", "registration_closed", "finished"]))
    .orderBy(asc(activity.startAt));

  const now = new Date();

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <PortalHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-8">
        <h1 className="font-serif-cn text-3xl font-bold">学术活动</h1>
        <p className="mt-2 text-sm text-ink/60">会议、年会与学术交流活动，在线报名。</p>

        {rows.length === 0 ? (
          <p className="mt-10 rounded-2xl border border-dashed border-ink/20 p-10 text-center text-sm text-ink/60">
            暂无公开活动。
          </p>
        ) : (
          <ul className="mt-8 space-y-4">
            {rows.map((item) => {
              const open = isRegistrationWindowOpen({
                status: item.status,
                registrationStartAt: item.registrationStartAt,
                registrationEndAt: item.registrationEndAt,
                now,
              });
              const badge = open
                ? "报名中"
                : item.status === "finished"
                  ? "已结束"
                  : item.registrationStartAt && now < item.registrationStartAt
                    ? "报名未开始"
                    : item.status === "registration_closed"
                      ? "报名截止"
                      : "报名已截止";
              return (
                <li
                  key={item.id}
                  className="rounded-2xl border border-ink/10 bg-white/60 p-5 transition-shadow hover:shadow-md hover:shadow-ink/5"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`rounded-full px-2 py-0.5 font-medium ${
                        open ? "bg-bamboo/15 text-bamboo" : "bg-ink/10 text-ink/55"
                      }`}
                    >
                      {badge}
                    </span>
                    <span className="rounded-full bg-ink/5 px-2 py-0.5 text-ink/55">
                      {modeLabels[item.mode] ?? item.mode}
                    </span>
                    {item.memberOnly ? (
                      <span className="rounded-full bg-cinnabar/10 px-2 py-0.5 text-cinnabar">
                        仅限会员
                      </span>
                    ) : null}
                  </div>
                  <h2 className="mt-2 font-serif-cn text-xl font-bold">
                    <Link className="transition-colors hover:text-bamboo" href={`/activities/${item.slug}`}>
                      {item.title}
                    </Link>
                  </h2>
                  <p className="mt-1 text-xs text-ink/55">
                    {item.startAt ? formatTime(item.startAt) : "时间待定"}
                    {item.endAt ? ` 至 ${formatTime(item.endAt)}` : ""}
                    {item.location ? ` · ${item.location}` : ""}
                    {item.capacity ? ` · 限额 ${item.capacity} 人` : ""}
                  </p>
                  {item.summary ? (
                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink/70">
                      {item.summary}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </main>
      <PortalFooter />
    </div>
  );
}
