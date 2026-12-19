/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";

import { eq, media } from "@qingjian/core";

import { getDb } from "@/lib/db";
import { deleteUpload, saveUpload } from "@/lib/storage";

export const MAX_MEDIA_BYTES = 5 * 1024 * 1024;

const ALLOWED_MEDIA_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

const ALLOWED_ATTACHMENT_TYPES: Record<string, string> = {
  ...ALLOWED_MEDIA_TYPES,
  "application/pdf": "pdf",
};

export interface StoredMedia {
  id: string;
  filename: string;
  storageKey: string;
}

export type StoreMediaResult = { ok: true; media: StoredMedia } | { ok: false; error: string };

function cleanFilename(name: string): string {
  const base = name.split(/[\\/]/).pop()?.trim() ?? "";
  return base.slice(0, 200) || "未命名文件";
}

async function storeFile(
  file: File,
  uploaderId: string,
  allowedTypes: Record<string, string>,
  typeError: string,
): Promise<StoreMediaResult> {
  if (file.size === 0) return { ok: false, error: "请选择要上传的文件。" };
  if (file.size > MAX_MEDIA_BYTES) return { ok: false, error: "文件大小不能超过 5 MB。" };
  const extension = allowedTypes[file.type];
  if (!extension) return { ok: false, error: typeError };

  const id = randomUUID();
  const storageKey = `${id}.${extension}`;
  const filename = cleanFilename(file.name);
  const buffer = Buffer.from(await file.arrayBuffer());

  try {
    await saveUpload(storageKey, buffer);
  } catch (error) {
    console.error("Save upload failed", error);
    return { ok: false, error: "保存文件失败，请检查上传目录权限。" };
  }

  try {
    await getDb().insert(media).values({
      id,
      filename,
      mimeType: file.type,
      size: file.size,
      storageKey,
      uploadedBy: uploaderId,
    });
  } catch (error) {
    console.error("Insert media failed", error);
    await deleteUpload(storageKey).catch(() => undefined);
    return { ok: false, error: "保存媒体记录失败，请稍后重试。" };
  }

  return { ok: true, media: { id, filename, storageKey } };
}

/** Validates an uploaded image, writes it to storage and records the `media` row. */
export async function storeImageUpload(file: File, uploaderId: string): Promise<StoreMediaResult> {
  return storeFile(file, uploaderId, ALLOWED_MEDIA_TYPES, "仅支持 JPG、PNG、WebP、GIF、AVIF 图片。");
}

/** Member supporting materials: images or PDF. */
export async function storeAttachmentUpload(
  file: File,
  uploaderId: string,
): Promise<StoreMediaResult> {
  return storeFile(file, uploaderId, ALLOWED_ATTACHMENT_TYPES, "仅支持 JPG、PNG、WebP、GIF、AVIF 图片或 PDF 文件。");
}

/** Deletes the storage object behind a media row that is no longer referenced. */
export async function discardMedia(mediaId: string): Promise<void> {
  const db = getDb();
  const rows = await db.select().from(media).where(eq(media.id, mediaId));
  const existing = rows[0];
  if (!existing) return;
  await db.delete(media).where(eq(media.id, mediaId));
  await deleteUpload(existing.storageKey).catch((error) => {
    console.error("Delete upload file failed", error);
  });
}
