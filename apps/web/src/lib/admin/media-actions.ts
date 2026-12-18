"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { eq, media } from "@qingjian/core";

import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { deleteUpload, saveUpload } from "@/lib/storage";

export interface MediaUploadState {
  error: string | null;
  uploadedName: string | null;
}

const MAX_MEDIA_BYTES = 5 * 1024 * 1024;

const ALLOWED_MEDIA_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function cleanFilename(name: string): string {
  const base = name.split(/[\\/]/).pop()?.trim() ?? "";
  return base.slice(0, 200) || "未命名文件";
}

export async function uploadMedia(
  _previous: MediaUploadState,
  formData: FormData,
): Promise<MediaUploadState> {
  const session = await requireAdmin("media.manage");
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "请选择要上传的图片文件。", uploadedName: null };
  }
  if (file.size > MAX_MEDIA_BYTES) {
    return { error: "图片大小不能超过 5 MB。", uploadedName: null };
  }
  const extension = ALLOWED_MEDIA_TYPES[file.type];
  if (!extension) {
    return { error: "仅支持 JPG、PNG、WebP、GIF、AVIF 图片。", uploadedName: null };
  }

  const id = randomUUID();
  const storageKey = `${id}.${extension}`;
  const filename = cleanFilename(file.name);
  const buffer = Buffer.from(await file.arrayBuffer());

  try {
    await saveUpload(storageKey, buffer);
  } catch (error) {
    console.error("Save upload failed", error);
    return { error: "保存文件失败，请检查上传目录权限。", uploadedName: null };
  }

  try {
    await getDb().insert(media).values({
      id,
      filename,
      mimeType: file.type,
      size: file.size,
      storageKey,
      uploadedBy: session.user.id,
    });
  } catch (error) {
    console.error("Insert media failed", error);
    await deleteUpload(storageKey).catch(() => undefined);
    return { error: "保存媒体记录失败，请稍后重试。", uploadedName: null };
  }

  await writeAudit({
    actorId: session.user.id,
    action: "media.upload",
    targetType: "media",
    targetId: id,
    diff: { filename, size: file.size, mimeType: file.type },
  });

  revalidatePath("/admin/media");
  return { error: null, uploadedName: filename };
}

export async function deleteMediaAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("media.manage");
  const id = field(formData, "id");
  if (!id) redirect("/admin/media");

  const db = getDb();
  const rows = await db.select().from(media).where(eq(media.id, id));
  const existing = rows[0];
  if (existing) {
    await db.delete(media).where(eq(media.id, id));
    await deleteUpload(existing.storageKey).catch((error) => {
      console.error("Delete upload file failed", error);
    });
    await writeAudit({
      actorId: session.user.id,
      action: "media.delete",
      targetType: "media",
      targetId: id,
      diff: { filename: existing.filename, storageKey: existing.storageKey },
    });
  }

  revalidatePath("/admin/media");
  revalidatePath("/");
  revalidatePath("/posts");
  revalidatePath("/activities");
  redirect("/admin/media");
}
