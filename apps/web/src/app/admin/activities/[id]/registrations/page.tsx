/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";

import {
  asc,
  desc,
  eq,
  activity,
  activityRegistration,
  getActivityRegistrationFields,
  user,
} from "@qingjian/core";

import { checkinUrl } from "@/lib/activity/checkin";
import {
  checkInRegistrationAction,
  registerActivityOnBehalfAction,
} from "@/lib/admin/activity-registration-actions";
import { cancelRegistrationAction } from "@/lib/admin/activity-actions";
import { getDb } from "@/lib/db";
import { publicBaseUrl } from "@/lib/payments/channels";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "报名名单 · 青简管理后台" };

const statusLabels: Record<string, string> = {
  pending_payment: "待缴费",
  confirmed: "已确认",
  waitlisted: "候补",
  cancelled: "已取消",
  attended: "已签到",
};

const proxyErrorMessages: Record<string, string> = {
  email_not_found: "找不到该邮箱对应的注册账号。请让参会者先注册账号，或核对邮箱。",
  not_found: "活动或账号不存在。",
  window_closed: "只有已发布或报名截止的活动支持后台代报名。",
  member_only: "该活动仅限有效会员，目标账号当前不具备会员资格。",
  already_registered: "目标账号已经报名该活动。",
  full: "活动名额已满，且未开启候补。",
  invalid_form: "报名表单填写不完整，请检查必填项与格式。",
  failed: "代报名失败，请稍后重试。",
  checkin_state: "只有已确认报名的记录才能签到。",
};

export default async function ActivityRegistrationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin("activities.manage");
  const { id } = await params;
  const { ok, error } = await searchParams;
  const db = getDb();
  const actRows = await db.select().from(activity).where(eq(activity.id, id));
  const act = actRows[0];
  if (!act) notFound();

  const rows = await db
    .select({
      registration: activityRegistration,
      userEmail: user.email,
    })
    .from(activityRegistration)
    .leftJoin(user, eq(activityRegistration.userId, user.id))
    .where(eq(activityRegistration.activityId, act.id))
    .orderBy(asc(activityRegistration.createdAt), desc(activityRegistration.id));

  const activeCount = rows.filter((r) =>
    ["pending_payment", "confirmed", "attended"].includes(r.registration.status),
  ).length;
  const registrationFields = getActivityRegistrationFields(act.formSchema);
  const selfCheckinLink = checkinUrl(act.id, publicBaseUrl());
  const checkinQrSvg = await QRCode.toString(selfCheckinLink, {
    type: "svg",
    margin: 1,
    width: 200,
    errorCorrectionLevel: "M",
  });

  return (
    <div>
      <p className="text-sm">
        <Link className="text-bamboo hover:underline" href="/admin/activities">
          ← 返回活动管理
        </Link>
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-cn text-2xl font-bold">报名名单 · {act.title}</h1>
          <p className="mt-1 text-sm text-ink/60">
            共 {rows.length} 条记录，确认/签到 {activeCount} 人
            {act.capacity ? ` / 限额 ${act.capacity}` : "（不限名额）"}
          </p>
        </div>
        <a
          href={`/admin/activities/${act.id}/registrations/export`}
          className="inline-flex h-10 items-center rounded-full border border-ink/15 px-5 text-sm font-medium text-ink/80 hover:bg-ink/5"
        >
          导出 CSV
        </a>
      </div>

      {ok === "proxy_registered" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">
          代报名成功，已发送站内通知。
        </p>
      ) : null}
      {ok === "checked_in" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">
          已签到。
        </p>
      ) : null}
      {ok === "checkin_undo" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">
          已撤销签到，恢复为已确认。
        </p>
      ) : null}
      {error ? (
        <p className="mt-4 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
          {proxyErrorMessages[error] ?? "操作失败，请稍后重试。"}
        </p>
      ) : null}

      <details className="mt-5 rounded-2xl border border-ink/10 bg-white/60 p-4 sm:p-5">
        <summary className="cursor-pointer text-sm font-medium text-ink/80">现场签到二维码</summary>
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
          <div
            className="w-[200px] shrink-0 rounded-2xl border border-ink/10 bg-white p-2"
            dangerouslySetInnerHTML={{ __html: checkinQrSvg }}
            aria-label="现场签到二维码"
          />
          <div className="text-xs leading-relaxed text-ink/65">
            <p>
              参会者用手机扫描上方二维码（或打开下方链接）并登录报名账号后，即可自助完成签到；只有「已确认」报名的账号才能签到成功，候补与未报名账号会被拒绝。
            </p>
            <p className="mt-2 break-all rounded-lg bg-paper/70 px-2.5 py-1.5 font-mono text-[11px] text-ink/70">
              {selfCheckinLink}
            </p>
            <p className="mt-2 text-ink/50">
              链接会根据当前站点地址生成；如 PUBLIC_BASE_URL 未配置，请将链接中的地址替换为正式域名后再投屏。
            </p>
          </div>
        </div>
      </details>

      <details className="mt-5 rounded-2xl border border-ink/10 bg-white/60 p-4 sm:p-5">
        <summary className="cursor-pointer text-sm font-medium text-ink/80">后台代报名</summary>
        <form action={registerActivityOnBehalfAction} className="mt-4 space-y-4">
          <input type="hidden" name="activityId" value={act.id} />
          <div>
            <label className="block text-sm font-medium text-ink/80" htmlFor="accountEmail">
              报名账号邮箱 <span className="text-cinnabar">*</span>
            </label>
            <input
              id="accountEmail"
              name="accountEmail"
              type="email"
              required
              placeholder="仅支持系统中已注册的账号"
              className="mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none focus:border-bamboo"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {registrationFields.map((field) => {
              const inputId = `proxy-field-${field.key}`;
              const inputName = `field_${field.key}`;
              return (
                <div
                  key={field.key}
                  className={field.type === "textarea" ? "sm:col-span-2" : ""}
                >
                  <label
                    className="block text-sm font-medium text-ink/80"
                    htmlFor={inputId}
                  >
                    {field.label}
                    {field.required ? <span className="ml-0.5 text-cinnabar">*</span> : null}
                  </label>
                  {field.type === "textarea" ? (
                    <textarea
                      id={inputId}
                      name={inputName}
                      rows={2}
                      required={field.required}
                      className="mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-bamboo"
                    />
                  ) : field.type === "select" ? (
                    <select
                      id={inputId}
                      name={inputName}
                      required={field.required}
                      defaultValue=""
                      className="mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none focus:border-bamboo"
                    >
                      <option value="">请选择</option>
                      {(field.options ?? []).map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={inputId}
                      name={inputName}
                      type={field.type === "text" ? "text" : field.type}
                      required={field.required}
                      className="mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none focus:border-bamboo"
                    />
                  )}
                </div>
              );
            })}
          </div>
          <button
            type="submit"
            className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
          >
            确认代报名
          </button>
        </form>
      </details>

      {rows.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-ink/20 bg-white/40 p-10 text-center text-sm text-ink/60">
          暂无报名记录。
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {rows.map(({ registration, userEmail }) => {
            const form = (registration.formData ?? {}) as Record<string, string | undefined>;
            const detailText = registrationFields
              .filter((field) => field.key !== "name")
              .map((field) => `${field.label}：${form[field.key] || "未填"}`)
              .join(" · ");
            return (
              <li
                key={registration.id}
                className="flex flex-col gap-3 rounded-2xl border border-ink/10 bg-white/60 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif-cn text-lg font-bold">{form.name ?? "—"}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        registration.status === "confirmed" || registration.status === "attended"
                          ? "bg-bamboo/15 text-bamboo"
                          : registration.status === "pending_payment" ||
                              registration.status === "waitlisted"
                            ? "bg-cinnabar/15 text-cinnabar"
                            : "bg-ink/10 text-ink/55"
                      }`}
                    >
                      {statusLabels[registration.status] ?? registration.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink/55">
                    {detailText}
                    {userEmail ? ` · ${userEmail}` : ""}
                  </p>
                  <p className="mt-0.5 text-xs text-ink/45">
                    报名于 {registration.createdAt.toLocaleString("zh-CN")}
                    {registration.checkedInAt
                      ? ` · 签到于 ${registration.checkedInAt.toLocaleString("zh-CN")}`
                      : ""}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {registration.status === "confirmed" ? (
                    <form action={checkInRegistrationAction}>
                      <input type="hidden" name="registrationId" value={registration.id} />
                      <input type="hidden" name="activityId" value={act.id} />
                      <input type="hidden" name="mode" value="in" />
                      <button
                        type="submit"
                        className="rounded-full border border-bamboo/40 px-3 py-1.5 text-xs font-medium text-bamboo hover:bg-bamboo/10"
                      >
                        签到
                      </button>
                    </form>
                  ) : null}
                  {registration.status === "attended" ? (
                    <form action={checkInRegistrationAction}>
                      <input type="hidden" name="registrationId" value={registration.id} />
                      <input type="hidden" name="activityId" value={act.id} />
                      <input type="hidden" name="mode" value="undo" />
                      <button
                        type="submit"
                        className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-medium text-ink/70 hover:bg-ink/5"
                      >
                        撤销签到
                      </button>
                    </form>
                  ) : null}
                  {registration.status === "pending_payment" ||
                  registration.status === "confirmed" ||
                  registration.status === "waitlisted" ? (
                    <form action={cancelRegistrationAction}>
                      <input type="hidden" name="registrationId" value={registration.id} />
                      <input type="hidden" name="activityId" value={act.id} />
                      <button
                        type="submit"
                        className="rounded-full border border-cinnabar/30 px-3 py-1.5 text-xs font-medium text-cinnabar hover:bg-cinnabar/10"
                      >
                        取消报名
                      </button>
                    </form>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
