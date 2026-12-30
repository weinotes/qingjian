/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { eq, banner } from "@qingjian/core";

import { BannerForm } from "@/components/admin/banner-form";
import { getDb } from "@/lib/db";
import { getImageMediaOptions } from "@/lib/media-options";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "编辑首页宣传图 · 青简管理后台" };

export default async function EditBannerPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("content.manage");
  const { id } = await params;
  const [rows, images] = await Promise.all([
    getDb().select().from(banner).where(eq(banner.id, id)),
    getImageMediaOptions(),
  ]);
  const item = rows[0];
  if (!item) notFound();
  return (
    <div className="max-w-3xl">
      <h1 className="font-serif-cn text-2xl font-bold">编辑首页宣传图</h1>
      <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
        <BannerForm
          images={images}
          banner={{
            id: item.id,
            title: item.title,
            subtitle: item.subtitle ?? "",
            imageMediaId: item.imageMediaId ?? "",
            linkUrl: item.linkUrl ?? "",
            sortOrder: item.sortOrder,
            isActive: item.isActive,
          }}
        />
      </div>
    </div>
  );
}
