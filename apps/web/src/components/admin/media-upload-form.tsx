/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import { useActionState } from "react";

import { uploadMedia, type MediaUploadState } from "@/lib/admin/media-actions";

const initialState: MediaUploadState = { error: null, uploadedName: null };

export function MediaUploadForm() {
  const [state, formAction, pending] = useActionState(uploadMedia, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          type="file"
          name="file"
          required
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          className="block w-full text-sm text-ink/75 file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:text-sm file:font-medium file:text-paper hover:file:bg-ink/90"
        />
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-paper transition-colors hover:bg-ink/90 disabled:opacity-60"
        >
          {pending ? "上传中…" : "上传图片"}
        </button>
      </div>
      <p className="text-xs text-ink/55">支持 JPG、PNG、WebP、GIF、AVIF，单张不超过 5 MB。</p>

      {state.error ? (
        <p className="rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
          {state.error}
        </p>
      ) : null}
      {state.uploadedName ? (
        <p className="rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo" role="status">
          已上传：{state.uploadedName}
        </p>
      ) : null}
    </form>
  );
}
