/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { election, eq } from "@qingjian/core";

import { ElectionForm } from "@/components/admin/election-form";
import { toDateTimeLocalValue } from "@/lib/datetime";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "编辑选举 · 青简管理后台" };

export default async function EditElectionPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("members.review");
  const { id } = await params;
  const rows = await getDb().select().from(election).where(eq(election.id, id));
  const existing = rows[0];
  if (!existing) notFound();
  return (
    <div className="max-w-2xl">
      <h1 className="font-serif-cn text-2xl font-bold">编辑选举</h1>
      <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
        <ElectionForm
          election={{
            id: existing.id,
            title: existing.title,
            slug: existing.slug,
            description: existing.description,
            opensAt: toDateTimeLocalValue(existing.opensAt),
            closesAt: toDateTimeLocalValue(existing.closesAt),
            maxChoices: existing.maxChoices,
            status: existing.status,
            resultsPublished: existing.resultsPublished,
          }}
        />
      </div>
    </div>
  );
}
