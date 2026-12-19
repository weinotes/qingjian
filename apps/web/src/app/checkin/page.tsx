/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

import { activity, activityRegistration, and, eq } from "@qingjian/core";

import { PortalFooter, PortalHeader } from "@/components/portal-chrome";
import {
  CHECKIN_RESULTS,
  isCheckinWindowOpen,
  verifyCheckinToken,
  type CheckinResult,
} from "@/lib/activity/checkin";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

import { confirmCheckinAction } from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "活动签到 · 青简",
  robots: { index: false, follow: false },
};

export default async function CheckinPage({
  searchParams,
}: {
  searchParams: Promise<{ activity?: string; token?: string; result?: string }>;
}) {
  const {
    activity: activityParam,
    token = "",
    result: resultParam,
  } = await searchParams;
  const activityId = activityParam?.trim() ?? "";
  const queryResult = CHECKIN_RESULTS.includes(resultParam as CheckinResult)
    ? (resultParam as CheckinResult)
    : null;
  const db = getDb();

  let result: CheckinResult = "invalid";
  let canConfirm = false;
  let activityTitle = "";
  let activitySlug = "";
  let checkedInAt: Date | null = null;
  let loginHref = "/login?next=%2Fmember";

  if (activityId) {
    const actRows = await db
      .select({ title: activity.title, slug: activity.slug })
      .from(activity)
      .where(eq(activity.id, activityId));
    const act = actRows[0];
    if (act) {
      activityTitle = act.title;
      activitySlug = act.slug;
    }
  }

  if (queryResult) {
    result = queryResult;
  } else if (activityId && token && verifyCheckinToken(activityId, token)) {
    const actRows = await db.select().from(activity).where(eq(activity.id, activityId));
    const act = actRows[0];
    if (!act) {
      result = "activity_missing";
    } else {
      activityTitle = act.title;
      activitySlug = act.slug;
      if (act.status === "draft" || act.status === "cancelled") {
        result = "activity_closed";
      } else {
        const user = await getSessionUser();
        if (!user) {
          result = "login_required";
          const next = new URLSearchParams({ activity: activityId, token }).toString();
          loginHref = `/login?next=${encodeURIComponent(`/checkin?${next}`)}`;
        } else {
          const regRows = await db
            .select()
            .from(activityRegistration)
            .where(
              and(
                eq(activityRegistration.activityId, act.id),
                eq(activityRegistration.userId, user.id),
              ),
            );
          const registration = regRows[0];
          if (!registration || registration.status === "cancelled") {
            result = "not_registered";
          } else if (registration.status === "attended") {
            result = "already";
            checkedInAt = registration.checkedInAt;
          } else if (registration.status === "waitlisted") {
            result = "not_confirmed";
          } else if (!isCheckinWindowOpen({ startAt: act.startAt, endAt: act.endAt })) {
            result = "outside_window";
          } else {
            canConfirm = true;
          }
        }
      }
    }
  }

  const messages: Record<CheckinResult, { title: string; body: string }> = {
    done: { title: "签到成功", body: `您已完成「${activityTitle || "活动"}」的签到。` },
    already: { title: "已签到", body: `您在「${activityTitle || "活动"}」已签到，无需重复操作。` },
    not_registered: {
      title: "未报名该活动",
      body: "当前账号没有该活动的有效报名记录。",
    },
    not_confirmed: {
      title: "尚未转为正式报名",
      body: "您目前在该活动的候补名单中，工作人员确认名额后方可签到。",
    },
    login_required: {
      title: "请先登录",
      body: "请先登录报名时使用的账号，然后再继续签到。",
    },
    invalid: {
      title: "二维码无效",
      body: "签到链接无效、已过期或已被修改，请重新扫描现场二维码。",
    },
    activity_missing: {
      title: "活动不存在",
      body: "该活动可能已被删除。",
    },
    activity_closed: {
      title: "活动不可签到",
      body: "活动尚未发布或已经取消。",
    },
    outside_window: {
      title: "不在签到时间内",
      body: "签到仅在活动开始前 24 小时至结束后 24 小时内开放。",
    },
  };

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <PortalHeader />
      <main className="mx-auto w-full max-w-md flex-1 px-5 py-12">
        <div className="rounded-2xl border border-ink/10 bg-white/70 p-8 text-center">
          {canConfirm ? (
            <>
              <p className="font-serif-cn text-2xl font-bold">确认签到</p>
              <p className="mt-2 text-sm leading-relaxed text-ink/65">
                您正在为「{activityTitle}」签到。点击下方按钮后将立即记为已签到。
              </p>
              <form action={confirmCheckinAction} className="mt-6">
                <input type="hidden" name="activityId" value={activityId} />
                <input type="hidden" name="token" value={token} />
                <button
                  type="submit"
                  className="inline-flex h-11 items-center rounded-full bg-ink px-6 text-sm font-semibold text-paper hover:bg-ink/90"
                >
                  确认签到
                </button>
              </form>
            </>
          ) : (
            <>
              <p className="font-serif-cn text-2xl font-bold">{messages[result].title}</p>
              <p className="mt-2 text-sm leading-relaxed text-ink/65">{messages[result].body}</p>
            </>
          )}
          {checkedInAt ? (
            <p className="mt-2 text-xs text-ink/50">
              签到时间：{checkedInAt.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}
            </p>
          ) : null}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {result === "login_required" ? (
              <Link
                href={loginHref}
                className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
              >
                去登录
              </Link>
            ) : null}
            {activitySlug ? (
              <Link
                href={`/activities/${activitySlug}`}
                className="inline-flex h-10 items-center rounded-full border border-ink/15 px-5 text-sm font-medium text-ink/80 hover:bg-ink/5"
              >
                查看活动详情
              </Link>
            ) : (
              <Link
                href="/"
                className="inline-flex h-10 items-center rounded-full border border-ink/15 px-5 text-sm font-medium text-ink/80 hover:bg-ink/5"
              >
                返回首页
              </Link>
            )}
          </div>
        </div>
      </main>
      <PortalFooter />
    </div>
  );
}
