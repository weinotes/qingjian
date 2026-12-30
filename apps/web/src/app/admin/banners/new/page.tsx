/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";

import { BannerForm } from "@/components/admin/banner-form";
import { getImageMediaOptions } from "@/lib/media-options";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "新建首页宣传图 · 青简管理后台" };

export default async function NewBannerPage() {
  await requireAdmin("content.manage");
  const images = await getImageMediaOptions();
  return (
    <div className="max-w-3xl">
      <h1 className="font-serif-cn text-2xl font-bold">新建首页宣传图</h1>
      <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
        <BannerForm images={images} />
      </div>
    </div>
  );
}
