/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import Link from "next/link";
import { useActionState } from "react";

import { initialActionState } from "@/lib/admin/action-state";
import { saveBanner } from "@/lib/admin/banner-actions";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const labelClass = "block text-sm font-medium text-ink/80";

export interface BannerFormValues {
  id?: string;
  title: string;
  subtitle: string;
  imageMediaId: string;
  linkUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export function BannerForm({
  banner,
  images,
}: {
  banner?: BannerFormValues;
  images: { id: string; filename: string }[];
}) {
  const [state, formAction, pending] = useActionState(saveBanner, initialActionState);
  const values: BannerFormValues = banner ?? {
    title: "",
    subtitle: "",
    imageMediaId: "",
    linkUrl: "",
    sortOrder: 0,
    isActive: true,
  };

  return (
    <form action={formAction} className="space-y-5">
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="title">
            标题
          </label>
          <input
            id="title"
            name="title"
            required
            maxLength={100}
            defaultValue={values.title}
            className={inputClass}
            placeholder="例如：2026 年度学术年会"
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="subtitle">
            副标题 / 说明（可选）
          </label>
          <input
            id="subtitle"
            name="subtitle"
            maxLength={300}
            defaultValue={values.subtitle}
            className={inputClass}
            placeholder="展示在标题下方的简短说明"
          />
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="imageMediaId">
          宣传图片 <span className="text-cinnabar">*</span>
        </label>
        <select
          id="imageMediaId"
          name="imageMediaId"
          required
          defaultValue={values.imageMediaId}
          className={inputClass}
        >
          <option value="">请选择图片</option>
          {images.map((item) => (
            <option key={item.id} value={item.id}>
              {item.filename}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-ink/50">
          图片来自媒体库（建议横图 16:10 或 3:2）。没有合适图片？前往{" "}
          <Link className="text-bamboo underline" href="/admin/media">
            媒体库
          </Link>{" "}
          上传。
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="linkUrl">
            点击跳转链接（可选）
          </label>
          <input
            id="linkUrl"
            name="linkUrl"
            maxLength={500}
            defaultValue={values.linkUrl}
            className={inputClass}
            placeholder="站内路径 /posts/annual 或 https://..."
          />
        </div>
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
      </div>

      <label className="flex items-center gap-2 text-sm text-ink/80">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked={values.isActive}
          className="h-4 w-4 rounded border-ink/25 accent-bamboo"
        />
        启用（在首页轮播位展示）
      </label>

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
          href="/admin/banners"
          className="inline-flex h-11 items-center rounded-full border border-ink/15 px-5 text-sm font-medium text-ink/75 hover:bg-ink/5"
        >
          取消
        </Link>
      </div>
    </form>
  );
}
