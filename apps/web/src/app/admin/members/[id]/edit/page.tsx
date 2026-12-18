import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { asc, eq, member, memberType } from "@qingjian/core";

import { MemberForm } from "@/components/admin/member-form";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "编辑会员档案 · 青简管理后台" };

export default async function EditMemberPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("members.edit");
  const { id } = await params;
  const db = getDb();
  const [memberRows, types] = await Promise.all([
    db.select().from(member).where(eq(member.id, id)),
    db
      .select({ id: memberType.id, name: memberType.name })
      .from(memberType)
      .orderBy(asc(memberType.sortOrder)),
  ]);
  const existing = memberRows[0];
  if (!existing) notFound();

  return (
    <div className="max-w-2xl">
      <h1 className="font-serif-cn text-2xl font-bold">编辑会员档案</h1>
      <p className="mt-1 text-sm text-ink/60">
        会员编号 {existing.memberNo ?? "尚未分配"} · 会费订单与缴费将在下一模块接入。
      </p>
      <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
        <MemberForm
          memberTypes={types}
          member={{
            id: existing.id,
            name: existing.name,
            organization: existing.organization ?? "",
            title: existing.title ?? "",
            researchField: existing.researchField ?? "",
            email: existing.email ?? "",
            phone: existing.phone ?? "",
            memberTypeId: existing.memberTypeId,
            status: existing.status,
            validFrom: existing.validFrom ?? "",
            validUntil: existing.validUntil ?? "",
            remark: existing.remark ?? "",
          }}
        />
      </div>
    </div>
  );
}
