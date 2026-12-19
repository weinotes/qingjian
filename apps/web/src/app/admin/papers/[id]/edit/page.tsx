/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { callForPapers, eq } from "@qingjian/core";

import { CallForm } from "@/components/admin/call-form";
import { toDateTimeLocalValue } from "@/lib/datetime";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "编辑征文 · 青简管理后台" };

export default async function EditPaperCallPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin("content.manage");
  const { id } = await params;
  const rows = await getDb().select().from(callForPapers).where(eq(callForPapers.id, id));
  const existing = rows[0];
  if (!existing) notFound();

  return (
    <div className="max-w-2xl">
      <h1 className="font-serif-cn text-2xl font-bold">编辑征文</h1>
      <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
        <CallForm
          call={{
            id: existing.id,
            title: existing.title,
            slug: existing.slug,
            summary: existing.summary ?? "",
            content: existing.content,
            opensAt: toDateTimeLocalValue(existing.opensAt),
            closesAt: toDateTimeLocalValue(existing.closesAt),
            status: existing.status,
          }}
        />
      </div>
    </div>
  );
}
