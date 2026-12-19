/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import Link from "next/link";
import { useActionState } from "react";

import { initialActionState } from "@/lib/admin/action-state";
import { saveCategory } from "@/lib/admin/content-actions";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const textareaClass =
  "mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm leading-relaxed outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const labelClass = "block text-sm font-medium text-ink/80";

export interface CategoryFormValues {
  id?: string;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  isVisible: boolean;
}

export function CategoryForm({ category }: { category?: CategoryFormValues }) {
  const [state, formAction, pending] = useActionState(saveCategory, initialActionState);
  const values: CategoryFormValues = category ?? {
    name: "",
    slug: "",
    description: "",
    sortOrder: 0,
    isVisible: true,
  };

  return (
    <form action={formAction} className="space-y-5">
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="name">
            栏目名称
          </label>
          <input
            id="name"
            name="name"
            required
            defaultValue={values.name}
            className={inputClass}
            placeholder="例如：通知公告"
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="slug">
            Slug（链接标识）
          </label>
          <input
            id="slug"
            name="slug"
            defaultValue={values.slug}
            className={inputClass}
            placeholder="留空自动生成，如 notices"
          />
        </div>
      </div>
      <div>
        <label className={labelClass} htmlFor="description">
          描述（可选）
        </label>
        <textarea
          id="description"
          name="description"
          rows={2}
          defaultValue={values.description}
          className={textareaClass}
        />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="sortOrder">
            排序（数字越小越靠前）
          </label>
          <input
            id="sortOrder"
            name="sortOrder"
            type="number"
            min={0}
            max={9999}
            defaultValue={values.sortOrder}
            className={inputClass}
          />
        </div>
        <div className="flex items-end pb-2">
          <label className="flex items-center gap-2 text-sm text-ink/80">
            <input
              type="checkbox"
              name="isVisible"
              defaultChecked={values.isVisible}
              className="h-4 w-4 rounded border-ink/25 accent-bamboo"
            />
            在前台显示
          </label>
        </div>
      </div>

      {state.error ? (
        <p className="rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
          {state.error}
        </p>
      ) : null}

      <div className="flex items-center gap-3 pt-1">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 items-center rounded-full bg-ink px-6 text-sm font-semibold text-paper transition-colors hover:bg-ink/90 disabled:opacity-60"
        >
          {pending ? "保存中…" : "保存"}
        </button>
        <Link
          href="/admin/categories"
          className="inline-flex h-11 items-center rounded-full border border-ink/15 px-5 text-sm font-medium text-ink/75 hover:bg-ink/5"
        >
          取消
        </Link>
      </div>
    </form>
  );
}
