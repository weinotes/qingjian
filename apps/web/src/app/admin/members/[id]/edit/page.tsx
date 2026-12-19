/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { asc, branch, eq, media, member, memberAttachment, memberType, user } from "@qingjian/core";

import { MemberForm } from "@/components/admin/member-form";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "编辑会员档案 · 青简管理后台" };

export default async function EditMemberPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("members.edit");
  const { id } = await params;
  const db = getDb();
  const [memberRows, types, branches] = await Promise.all([
    db.select().from(member).where(eq(member.id, id)),
    db
      .select({ id: memberType.id, name: memberType.name })
      .from(memberType)
      .orderBy(asc(memberType.sortOrder)),
    db
      .select({ id: branch.id, name: branch.name, isActive: branch.isActive })
      .from(branch)
      .orderBy(asc(branch.sortOrder), asc(branch.name)),
  ]);
  const existing = memberRows[0];
  if (!existing) notFound();

  const accountRows = existing.userId
    ? await db.select({ email: user.email }).from(user).where(eq(user.id, existing.userId))
    : [];
  const accountEmail = accountRows[0]?.email ?? null;
  const attachmentRows = await db
    .select({
      label: memberAttachment.label,
      filename: media.filename,
      storageKey: media.storageKey,
    })
    .from(memberAttachment)
    .innerJoin(media, eq(memberAttachment.mediaId, media.id))
    .where(eq(memberAttachment.memberId, id));

  return (
    <div className="max-w-2xl">
      <h1 className="font-serif-cn text-2xl font-bold">编辑会员档案</h1>
      <p className="mt-1 text-sm text-ink/60">
        会员编号 {existing.memberNo ?? "尚未分配"} · 修改后将同步到会员中心与续费提醒。
      </p>
      <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
        <MemberForm
          memberTypes={types}
          branches={branches}
          member={{
            id: existing.id,
            name: existing.name,
            organization: existing.organization ?? "",
            title: existing.title ?? "",
            researchField: existing.researchField ?? "",
            email: existing.email ?? "",
            phone: existing.phone ?? "",
            memberTypeId: existing.memberTypeId,
            branchId: existing.branchId ?? "",
            status: existing.status,
            validFrom: existing.validFrom ?? "",
            validUntil: existing.validUntil ?? "",
            remark: existing.remark ?? "",
            accountEmail,
          }}
        />
      </div>
      {attachmentRows.length > 0 ? (
        <div className="mt-4 rounded-2xl border border-ink/10 bg-white/60 p-6 text-sm">
          <h2 className="font-serif-cn text-base font-bold">证明材料</h2>
          <ul className="mt-3 space-y-1.5 text-xs text-ink/70">
            {attachmentRows.map((item, index) => (
              <li key={`${item.storageKey}-${index}`}>
                <span className="rounded-full bg-ink/5 px-2 py-0.5 text-ink/60">
                  {item.label ?? "证明材料"}
                </span>{" "}
                <a
                  className="text-bamboo underline"
                  href={`/uploads/${item.storageKey}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {item.filename}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
