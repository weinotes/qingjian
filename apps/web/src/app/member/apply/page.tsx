/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { asc, eq, formatFenAsYuan, getMembershipFormFields, member, memberType } from "@qingjian/core";

import { ApplyForm } from "@/components/member/apply-form";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { getOrgTerm } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "申请入会 · 青简 Qingjian" };

export default async function ApplyPage() {
  const user = await requireUser();
  const db = getDb();
  const existingMember = await db
    .select({ id: member.id })
    .from(member)
    .where(eq(member.userId, user.id));
  if (existingMember[0]) redirect("/member");

  const types = await db
    .select()
    .from(memberType)
    .where(eq(memberType.isActive, true))
    .orderBy(asc(memberType.sortOrder), asc(memberType.name));
  const orgTerm = await getOrgTerm();

  return (
    <div className="max-w-2xl">
      <h1 className="font-serif-cn text-2xl font-bold">填写入会申请</h1>
      <p className="mt-1.5 text-sm text-ink/60">请如实填写以下信息，提交后由秘书处审核。</p>
      <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
        {types.length === 0 ? (
          <p className="text-sm text-ink/65">暂未开放会员类型，请联系{orgTerm}秘书处。</p>
        ) : (
          <ApplyForm
            memberTypes={types.map((type) => ({
              id: type.id,
              name: type.name,
              feeYuan: formatFenAsYuan(type.feeAmount),
              durationMonths: type.durationMonths,
              eligibilityNote: type.eligibilityNote,
              fields: getMembershipFormFields(type.formSchema),
            }))}
            defaults={{ name: user.name, email: user.email }}
          />
        )}
      </div>
    </div>
  );
}
