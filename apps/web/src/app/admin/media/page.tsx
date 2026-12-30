/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";

import { desc, media } from "@qingjian/core";

import { MediaUploadForm } from "@/components/admin/media-upload-form";
import { deleteMediaAction } from "@/lib/admin/media-actions";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "媒体库 · 青简管理后台" };

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export default async function AdminMediaPage() {
  await requireAdmin("media.manage");
  const rows = await getDb().select().from(media).orderBy(desc(media.createdAt)).limit(200);

  return (
    <div>
      <div>
        <h1 className="font-serif-cn text-2xl font-bold">媒体库</h1>
        <p className="mt-1 text-sm text-ink/60">
          上传文章封面与活动图片，上传后可在文章、活动的编辑页中选择作为封面。
        </p>
      </div>

      <section className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-5 sm:p-6">
        <h2 className="font-serif-cn text-lg font-bold">上传图片</h2>
        <div className="mt-4">
          <MediaUploadForm />
        </div>
      </section>

      <section className="mt-6">
        <div className="flex items-end justify-between gap-3">
          <h2 className="font-serif-cn text-lg font-bold">已上传图片</h2>
          <span className="text-xs text-ink/55">共 {rows.length} 张</span>
        </div>
        {rows.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-ink/20 bg-white/40 p-10 text-center text-sm text-ink/60">
            还没有上传图片。上传后图片会出现在这里，并可用于文章与活动封面。
          </div>
        ) : (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((item) => {
              const url = `/uploads/${item.storageKey}`;
              return (
                <li
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-ink/10 bg-white/70"
                >
                  <div className="aspect-video w-full bg-paper/70">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={item.filename}
                      className="h-full w-full object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                  <div className="space-y-2 p-4">
                    <p className="truncate text-sm font-medium" title={item.filename}>
                      {item.filename}
                    </p>
                    <p className="text-xs text-ink/55">
                      {formatSize(item.size)} · {item.mimeType} ·{" "}
                      {item.createdAt.toLocaleDateString("zh-CN")}
                    </p>
                    <p className="truncate rounded-lg bg-paper/70 px-2.5 py-1.5 text-xs text-ink/60">
                      {url}
                    </p>
                    <form action={deleteMediaAction}>
                      <input type="hidden" name="id" value={item.id} />
                      <button
                        type="submit"
                        className="rounded-full border border-cinnabar/30 px-3 py-1.5 text-xs font-medium text-cinnabar hover:bg-cinnabar/10"
                      >
                        删除图片
                      </button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
