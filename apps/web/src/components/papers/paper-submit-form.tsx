/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import { useActionState } from "react";

import { initialActionState } from "@/lib/admin/action-state";
import { submitPaperAction } from "@/lib/papers/actions";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const textareaClass =
  "mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm leading-relaxed outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const labelClass = "block text-sm font-medium text-ink/80";

export function PaperSubmitForm({
  callId,
  initialTitle,
  initialContent,
  resubmission = false,
}: {
  callId: string;
  initialTitle?: string;
  initialContent?: string;
  resubmission?: boolean;
}) {
  const [state, formAction, pending] = useActionState(submitPaperAction, initialActionState);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="callId" value={callId} />
      <div>
        <label className={labelClass} htmlFor="paper-title">
          文章标题
        </label>
        <input
          id="paper-title"
          name="title"
          required
          maxLength={200}
          defaultValue={initialTitle ?? ""}
          className={inputClass}
          placeholder="例如：试论毛泽东诗词中的革命浪漫主义"
        />
      </div>
      <div>
        <label className={labelClass} htmlFor="paper-content">
          文章正文（纯文本或 Markdown）
        </label>
        <textarea
          id="paper-content"
          name="content"
          required
          rows={14}
          defaultValue={initialContent ?? ""}
          className={textareaClass}
        />
      </div>
      <div>
        <label className={labelClass} htmlFor="paper-attachment">
          附件（可选，图片或 PDF，5 MB 以内）
        </label>
        <input
          id="paper-attachment"
          name="attachment"
          type="file"
          accept="image/*,application/pdf"
          className="mt-1.5 block w-full text-sm text-ink/70 file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-ink/10 file:px-4 file:py-2 file:text-sm file:font-medium file:text-ink hover:file:bg-ink/15"
        />
      </div>
      {state.error ? (
        <p className="rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-11 items-center rounded-full bg-ink px-6 text-sm font-semibold text-paper transition-colors hover:bg-ink/90 disabled:opacity-60"
      >
        {pending ? "提交中…" : resubmission ? "重新提交稿件" : "提交稿件"}
      </button>
    </form>
  );
}
