/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { eq, page } from "@qingjian/core";

import { PageForm } from "@/components/admin/page-form";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "编辑单页 · 青简管理后台" };

export default async function EditPagePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("content.manage");
  const { id } = await params;
  const rows = await getDb().select().from(page).where(eq(page.id, id));
  const existing = rows[0];
  if (!existing) notFound();

  return (
    <div className="max-w-3xl">
      <h1 className="font-serif-cn text-2xl font-bold">编辑单页</h1>
      <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
        <PageForm
          page={{
            id: existing.id,
            title: existing.title,
            slug: existing.slug,
            content: existing.content,
            status: existing.status,
            seoTitle: existing.seoTitle ?? "",
            seoDescription: existing.seoDescription ?? "",
          }}
        />
      </div>
    </div>
  );
}
