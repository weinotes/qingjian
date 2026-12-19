/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { category, eq } from "@qingjian/core";

import { CategoryForm } from "@/components/admin/category-form";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "编辑栏目 · 青简管理后台" };

export default async function EditCategoryPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("content.manage");
  const { id } = await params;
  const rows = await getDb().select().from(category).where(eq(category.id, id));
  const existing = rows[0];
  if (!existing) notFound();

  return (
    <div className="max-w-2xl">
      <h1 className="font-serif-cn text-2xl font-bold">编辑栏目</h1>
      <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
        <CategoryForm
          category={{
            id: existing.id,
            name: existing.name,
            slug: existing.slug,
            description: existing.description ?? "",
            sortOrder: existing.sortOrder,
            isVisible: existing.isVisible,
          }}
        />
      </div>
    </div>
  );
}
