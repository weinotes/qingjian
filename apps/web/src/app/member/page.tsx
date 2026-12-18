import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import {
  and,
  count,
  desc,
  eq,
  isNull,
  notification,
  activity,
  activityRegistration,
  member,
  membershipApplication,
  memberType,
} from "@qingjian/core";

import { getDb } from "@/lib/db";
import { markNotificationsReadAction } from "@/lib/member/notification-actions";
import { getRolesForUser, requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "会员中心 · 青简 Qingjian" };

const applicationStatusLabels: Record<string, string> = {
  submitted: "审核中",
  approved: "已通过",
  rejected: "已驳回",
  withdrawn: "已撤回",
};

const memberStatusLabels: Record<string, string> = {
  active: "有效",
  expired: "已过期",
  suspended: "已暂停",
  resigned: "已退会",
};

export default async function MemberHomePage() {
  const user = await requireUser();
  const db = getDb();

  const [memberRows, applications, registrations, notifications, unreadRows] = await Promise.all([
    db
      .select({ member, typeName: memberType.name, typeCode: memberType.code })
      .from(member)
      .leftJoin(memberType, eq(member.memberTypeId, memberType.id))
      .where(eq(member.userId, user.id)),
    db
      .select({
        id: membershipApplication.id,
        status: membershipApplication.status,
        createdAt: membershipApplication.createdAt,
        reviewComment: membershipApplication.reviewComment,
        typeName: memberType.name,
      })
      .from(membershipApplication)
      .leftJoin(memberType, eq(membershipApplication.memberTypeId, memberType.id))
      .where(eq(membershipApplication.userId, user.id))
      .orderBy(desc(membershipApplication.createdAt)),
    db
      .select({
        id: activityRegistration.id,
        status: activityRegistration.status,
        createdAt: activityRegistration.createdAt,
        title: activity.title,
        slug: activity.slug,
        startAt: activity.startAt,
      })
      .from(activityRegistration)
      .leftJoin(activity, eq(activityRegistration.activityId, activity.id))
      .where(eq(activityRegistration.userId, user.id))
      .orderBy(desc(activityRegistration.createdAt)),
    db
      .select()
      .from(notification)
      .where(eq(notification.userId, user.id))
      .orderBy(desc(notification.createdAt))
      .limit(20),
    db
      .select({ value: count() })
      .from(notification)
      .where(and(eq(notification.userId, user.id), isNull(notification.readAt))),
  ]);

  const record = memberRows[0];
  const unreadCount = unreadRows[0]?.value ?? 0;

  if (!record && applications.length === 0) {
    const roles = await getRolesForUser(user.id);
    if (roles.length > 0) redirect("/admin");
  }

  return (
    <div>
      <h1 className="font-serif-cn text-2xl font-bold sm:text-3xl">会员中心</h1>
      <p className="mt-1.5 text-sm text-ink/60">您好，{user.name}。</p>

      {record ? (
        <section className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-ink/55">会员档案</p>
              <h2 className="mt-1 font-serif-cn text-xl font-bold">{record.member.name}</h2>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                record.member.status === "active"
                  ? record.member.validUntil
                    ? "bg-bamboo/15 text-bamboo"
                    : "bg-cinnabar/15 text-cinnabar"
                  : "bg-ink/10 text-ink/60"
              }`}
            >
              {record.member.status === "active" && !record.member.validUntil
                ? "待缴会费"
                : (memberStatusLabels[record.member.status] ?? record.member.status)}
            </span>
          </div>
          <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-ink/55">会员编号</dt>
              <dd className="mt-0.5 font-semibold">{record.member.memberNo ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-ink/55">会员类型</dt>
              <dd className="mt-0.5 font-semibold">{record.typeName ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-ink/55">有效期</dt>
              <dd className="mt-0.5 font-semibold">
                {record.member.validFrom && record.member.validUntil
                  ? `${record.member.validFrom} 至 ${record.member.validUntil}`
                  : "待缴纳会费后生效"}
              </dd>
            </div>
            <div>
              <dt className="text-ink/55">工作单位</dt>
              <dd className="mt-0.5 font-semibold">{record.member.organization ?? "—"}</dd>
            </div>
          </dl>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              href="/member/orders"
              className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
            >
              {record.member.validUntil ? "续费 / 查看会费订单" : "缴纳会费"}
            </Link>
          </div>
        </section>
      ) : null}

      <section id="notifications" className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif-cn text-lg font-bold">
            消息通知
            {unreadCount > 0 ? (
              <span className="ml-2 rounded-full bg-cinnabar/15 px-2 py-0.5 text-xs font-medium text-cinnabar">
                {unreadCount} 条未读
              </span>
            ) : null}
          </h2>
          {unreadCount > 0 ? (
            <form action={markNotificationsReadAction}>
              <button
                type="submit"
                className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-medium text-ink/75 transition-colors hover:bg-ink/5"
              >
                全部标为已读
              </button>
            </form>
          ) : null}
        </div>
        {notifications.length === 0 ? (
          <p className="mt-4 text-sm text-ink/60">暂无通知。入会审核、会费确认、活动和续费提醒会显示在这里。</p>
        ) : (
          <ul className="mt-4 space-y-3 text-sm">
            {notifications.map((item) => (
              <li
                key={item.id}
                className={`rounded-xl border p-3 ${
                  item.readAt ? "border-ink/8 bg-white/50" : "border-bamboo/25 bg-bamboo/5"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-medium text-ink/85">
                    {!item.readAt ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-cinnabar" aria-hidden />
                    ) : null}
                    {item.link ? (
                      <Link className="transition-colors hover:text-bamboo" href={item.link}>
                        {item.title}
                      </Link>
                    ) : (
                      item.title
                    )}
                  </span>
                  <span className="text-xs text-ink/45">
                    {item.createdAt.toLocaleString("zh-CN", {
                      timeZone: "Asia/Shanghai",
                      month: "numeric",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: false,
                    })}
                  </span>
                </div>
                {item.body ? (
                  <p className="mt-1.5 text-xs leading-relaxed whitespace-pre-wrap text-ink/65">
                    {item.body}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {applications.length > 0 ? (
        <section className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
          <h2 className="font-serif-cn text-lg font-bold">入会申请</h2>
          <ul className="mt-4 space-y-3 text-sm">
            {applications.map((app) => (
              <li
                key={app.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/5 pb-3 last:border-0 last:pb-0"
              >
                <span>
                  {app.typeName ?? "会员"} · {app.createdAt.toLocaleDateString("zh-CN")}
                  {app.reviewComment ? (
                    <span className="ml-2 text-xs text-ink/55">审核意见：{app.reviewComment}</span>
                  ) : null}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    app.status === "approved"
                      ? "bg-bamboo/15 text-bamboo"
                      : app.status === "rejected"
                        ? "bg-cinnabar/15 text-cinnabar"
                        : "bg-ink/10 text-ink/60"
                  }`}
                >
                  {applicationStatusLabels[app.status] ?? app.status}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {registrations.length > 0 ? (
        <section className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
          <h2 className="font-serif-cn text-lg font-bold">我的活动报名</h2>
          <ul className="mt-4 space-y-3 text-sm">
            {registrations.map((reg) => (
              <li
                key={reg.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/5 pb-3 last:border-0 last:pb-0"
              >
                <span>
                  {reg.slug ? (
                    <Link className="font-medium hover:text-bamboo" href={`/activities/${reg.slug}`}>
                      {reg.title ?? "活动"}
                    </Link>
                  ) : (
                    "活动"
                  )}
                  {reg.startAt
                    ? ` · ${reg.startAt.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })}`
                    : ""}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    reg.status === "confirmed" || reg.status === "attended"
                      ? "bg-bamboo/15 text-bamboo"
                      : reg.status === "waitlisted"
                        ? "bg-cinnabar/15 text-cinnabar"
                        : "bg-ink/10 text-ink/55"
                  }`}
                >
                  {reg.status === "confirmed"
                    ? "已报名"
                    : reg.status === "waitlisted"
                      ? "候补中"
                      : reg.status === "attended"
                        ? "已签到"
                        : "已取消"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {!record ? (
        <section className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
          {applications.some((app) => app.status === "submitted") ? (
            <p className="text-sm text-ink/70">
              您的入会申请正在审核中，请耐心等待秘书处处理。
            </p>
          ) : (
            <>
              <h2 className="font-serif-cn text-lg font-bold">申请入会</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink/70">
                {applications.some((app) => app.status === "rejected")
                  ? "您上一次的申请已被驳回，可以修改信息后重新提交。"
                  : "填写入会申请表并提交，秘书处审核通过后即可成为会员。"}
              </p>
              <Link
                href="/member/apply"
                className="mt-4 inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
              >
                填写入会申请
              </Link>
            </>
          )}
        </section>
      ) : null}
    </div>
  );
}
