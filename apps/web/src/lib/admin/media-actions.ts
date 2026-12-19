/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { eq, media } from "@qingjian/core";

import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { discardMedia, storeImageUpload } from "@/lib/media-store";
import { requireAdmin } from "@/lib/session";

export interface MediaUploadState {
  error: string | null;
  uploadedName: string | null;
}

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function uploadMedia(
  _previous: MediaUploadState,
  formData: FormData,
): Promise<MediaUploadState> {
  const session = await requireAdmin("media.manage");
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { error: "请选择要上传的图片文件。", uploadedName: null };
  }

  const result = await storeImageUpload(file, session.user.id);
  if (!result.ok) return { error: result.error, uploadedName: null };

  await writeAudit({
    actorId: session.user.id,
    action: "media.upload",
    targetType: "media",
    targetId: result.media.id,
    diff: {
      filename: result.media.filename,
      size: file.size,
      mimeType: file.type,
    },
  });

  revalidatePath("/admin/media");
  return { error: null, uploadedName: result.media.filename };
}

export async function deleteMediaAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("media.manage");
  const id = field(formData, "id");
  if (!id) redirect("/admin/media");

  const rows = await getDb().select().from(media).where(eq(media.id, id));
  const existing = rows[0];
  if (existing) {
    await discardMedia(id);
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
