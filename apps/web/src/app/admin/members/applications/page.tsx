/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";

import {
  asc,
  desc,
  eq,
  getMembershipFormFields,
  inArray,
  media,
  memberAttachment,
  membershipApplication,
  memberType,
  user,
} from "@qingjian/core";

import { approveApplicationAction, rejectApplicationAction } from "@/lib/member/actions";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "入会审核 · 青简管理后台" };

export default async function AdminApplicationsPage() {
  await requireAdmin("members.review");
  const db = getDb();
  const [pending, processed] = await Promise.all([
    db
      .select({
        application: membershipApplication,
        typeName: memberType.name,
        typeSchema: memberType.formSchema,
        userEmail: user.email,
        userName: user.name,
      })
      .from(membershipApplication)
      .leftJoin(memberType, eq(membershipApplication.memberTypeId, memberType.id))
      .leftJoin(user, eq(membershipApplication.userId, user.id))
      .where(eq(membershipApplication.status, "submitted"))
      .orderBy(asc(membershipApplication.createdAt)),
    db
      .select({
        id: membershipApplication.id,
        status: membershipApplication.status,
        reviewedAt: membershipApplication.reviewedAt,
        reviewComment: membershipApplication.reviewComment,
        typeName: memberType.name,
        userEmail: user.email,
      })
      .from(membershipApplication)
      .leftJoin(memberType, eq(membershipApplication.memberTypeId, memberType.id))
      .leftJoin(user, eq(membershipApplication.userId, user.id))
      .where(eq(membershipApplication.status, "approved"))
      .orderBy(desc(membershipApplication.reviewedAt))
      .limit(5),
  ]);

  const pendingIds = pending.map((item) => item.application.id);
  const attachmentRows = pendingIds.length
    ? await db
        .select({
          applicationId: memberAttachment.applicationId,
          label: memberAttachment.label,
          filename: media.filename,
          storageKey: media.storageKey,
        })
        .from(memberAttachment)
        .innerJoin(media, eq(memberAttachment.mediaId, media.id))
        .where(inArray(memberAttachment.applicationId, pendingIds))
    : [];
  const attachmentsByApplication = new Map<string, typeof attachmentRows>();
  for (const row of attachmentRows) {
    if (!row.applicationId) continue;
    const list = attachmentsByApplication.get(row.applicationId) ?? [];
    list.push(row);
    attachmentsByApplication.set(row.applicationId, list);
  }

  return (
    <div>
      <h1 className="font-serif-cn text-2xl font-bold">入会审核</h1>
      <p className="mt-1 text-sm text-ink/60">待审核 {pending.length} 份。通过后将自动生成会员档案与会员编号。</p>

      {pending.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-ink/20 bg-white/40 p-10 text-center text-sm text-ink/60">
          暂无待审核的入会申请。
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {pending.map(({ application, typeName, typeSchema, userEmail, userName }) => {
            const form = (application.formData ?? {}) as Record<string, string | undefined>;
            const fields = getMembershipFormFields(typeSchema).filter((field) => field.key !== "name");
            const knownKeys = new Set(fields.map((field) => field.key));
            const extraKeys = Object.keys(form).filter(
              (key) => key !== "name" && !knownKeys.has(key),
            );
            const entries = [
              ...fields.map((field) => ({ label: field.label, value: form[field.key] ?? "" })),
              ...extraKeys.map((key) => ({ label: key, value: form[key] ?? "" })),
            ];
            const attachments = attachmentsByApplication.get(application.id) ?? [];
            return (
              <li key={application.id} className="rounded-2xl border border-ink/10 bg-white/60 p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-serif-cn text-lg font-bold">{form.name ?? userName}</span>
                  <span className="rounded-full bg-bamboo/10 px-2 py-0.5 text-xs font-medium text-bamboo">
                    {typeName ?? "会员"}
                  </span>
                  <span className="text-xs text-ink/50">
                    申请于 {application.createdAt.toLocaleString("zh-CN")}
                  </span>
                </div>
                <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-sm text-ink/75 sm:grid-cols-2">
                  <div>
                    <dt className="inline text-ink/50">账号邮箱：</dt>
                    <dd className="inline">{userEmail ?? "—"}</dd>
                  </div>
                  {entries.map((entry) => (
                    <div key={entry.label}>
                      <dt className="inline text-ink/50">{entry.label}：</dt>
                      <dd className="inline">{entry.value || "—"}</dd>
                    </div>
                  ))}
                </dl>
                {attachments.length > 0 ? (
                  <p className="mt-2 text-xs text-ink/65">
                    证明材料：
                    {attachments.map((item, index) => (
                      <span key={`${item.storageKey}-${index}`}>
                        {index > 0 ? " · " : ""}
                        <a
                          className="text-bamboo underline"
                          href={`/uploads/${item.storageKey}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {item.label ?? "附件"}：{item.filename}
                        </a>
                      </span>
                    ))}
                  </p>
                ) : null}
                <div className="mt-4 flex flex-wrap items-start gap-3">
                  <form action={approveApplicationAction}>
                    <input type="hidden" name="id" value={application.id} />
                    <button
                      type="submit"
                      className="inline-flex h-9 items-center rounded-full bg-ink px-4 text-xs font-semibold text-paper hover:bg-ink/90"
                    >
                      通过申请
                    </button>
                  </form>
                  <form action={rejectApplicationAction} className="flex flex-1 flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={application.id} />
                    <input
                      name="comment"
                      placeholder="驳回原因（可选）"
                      className="h-9 min-w-0 flex-1 rounded-full border border-ink/15 bg-white px-3.5 text-xs outline-none focus:border-bamboo"
                    />
                    <button
                      type="submit"
                      className="inline-flex h-9 items-center rounded-full border border-cinnabar/30 px-4 text-xs font-medium text-cinnabar hover:bg-cinnabar/10"
                    >
                      驳回
                    </button>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {processed.length > 0 ? (
        <section className="mt-10">
          <h2 className="font-serif-cn text-lg font-bold">最近已通过</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {processed.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink/10 bg-white/50 px-4 py-2.5"
              >
                <span>
                  {row.userEmail ?? "—"} · {row.typeName ?? "会员"}
                </span>
                <span className="text-xs text-ink/55">
                  {row.reviewedAt ? row.reviewedAt.toLocaleString("zh-CN") : "—"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
