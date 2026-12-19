/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import Link from "next/link";
import { useActionState } from "react";

import { initialActionState } from "@/lib/admin/action-state";
import { updateOwnProfile } from "@/lib/member/actions";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const labelClass = "block text-sm font-medium text-ink/80";

export interface ProfileFormValues {
  name: string;
  organization: string;
  title: string;
  researchField: string;
  phone: string;
  email: string;
}

export function ProfileForm({ profile }: { profile: ProfileFormValues }) {
  const [state, formAction, pending] = useActionState(updateOwnProfile, initialActionState);

  return (
    <form action={formAction} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="name">
            姓名
          </label>
          <input
            id="name"
            name="name"
            required
            defaultValue={profile.name}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="organization">
            工作单位
          </label>
          <input
            id="organization"
            name="organization"
            defaultValue={profile.organization}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="title">
            职称 / 职务
          </label>
          <input id="title" name="title" defaultValue={profile.title} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="researchField">
            研究领域
          </label>
          <input
            id="researchField"
            name="researchField"
            defaultValue={profile.researchField}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="phone">
            联系电话
          </label>
          <input
            id="phone"
            name="phone"
            inputMode="tel"
            defaultValue={profile.phone}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="email">
            联系邮箱
          </label>
          <input
            id="email"
            name="email"
            type="email"
            defaultValue={profile.email}
            className={inputClass}
          />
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
          href="/member"
          className="inline-flex h-11 items-center rounded-full border border-ink/15 px-5 text-sm font-medium text-ink/75 hover:bg-ink/5"
        >
          返回会员中心
        </Link>
      </div>
    </form>
  );
}
