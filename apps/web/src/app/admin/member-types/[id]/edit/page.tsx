/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { eq, formatFenAsYuan, getMembershipFormFields, memberType } from "@qingjian/core";

import { MemberTypeForm } from "@/components/admin/member-type-form";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "编辑会员类型 · 青简管理后台" };

export default async function EditMemberTypePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("members.edit");
  const { id } = await params;
  const rows = await getDb().select().from(memberType).where(eq(memberType.id, id));
  const existing = rows[0];
  if (!existing) notFound();

  return (
    <div className="max-w-2xl">
      <h1 className="font-serif-cn text-2xl font-bold">编辑会员类型</h1>
      <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
        <MemberTypeForm
          memberType={{
            id: existing.id,
            name: existing.name,
            code: existing.code,
            feeYuan: formatFenAsYuan(existing.feeAmount),
            durationMonths: existing.durationMonths,
            requiresApproval: existing.requiresApproval,
            isActive: existing.isActive,
            sortOrder: existing.sortOrder,
            eligibilityNote: existing.eligibilityNote ?? "",
            fields: getMembershipFormFields(existing.formSchema),
          }}
        />
      </div>
    </div>
  );
}
