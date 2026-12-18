"use client";

import Link from "next/link";
import { useActionState } from "react";

import { initialActionState } from "@/lib/admin/action-state";
import { submitApplication } from "@/lib/member/actions";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const textareaClass =
  "mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm leading-relaxed outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const labelClass = "block text-sm font-medium text-ink/80";

export interface ApplyFormProps {
  memberTypes: { id: string; name: string; feeYuan: string; durationMonths: number; eligibilityNote: string | null }[];
  defaults: { name: string; email: string };
}

export function ApplyForm({ memberTypes, defaults }: ApplyFormProps) {
  const [state, formAction, pending] = useActionState(submitApplication, initialActionState);

  return (
    <form action={formAction} className="space-y-5">
      <div>
        <label className={labelClass} htmlFor="memberTypeId">
          会员类型
        </label>
        <select id="memberTypeId" name="memberTypeId" required className={inputClass}>
          {memberTypes.map((type) => (
            <option key={type.id} value={type.id}>
              {type.name}（会费 ¥{type.feeYuan} / {type.durationMonths} 个月）
            </option>
          ))}
        </select>
        {memberTypes[0]?.eligibilityNote ? (
          <p className="mt-1.5 text-xs text-ink/55">入会条件：{memberTypes[0].eligibilityNote}</p>
        ) : null}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="name">
            姓名
          </label>
          <input id="name" name="name" required defaultValue={defaults.name} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="organization">
            工作单位
          </label>
          <input id="organization" name="organization" className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="title">
            职称 / 职务
          </label>
          <input id="title" name="title" className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="researchField">
            研究方向
          </label>
          <input id="researchField" name="researchField" className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="phone">
            联系电话
          </label>
          <input id="phone" name="phone" inputMode="tel" className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="email">
            联系邮箱
          </label>
          <input
            id="email"
            name="email"
            type="email"
            defaultValue={defaults.email}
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
          {pending ? "提交中…" : "提交申请"}
        </button>
        <Link
          href="/member"
          className="inline-flex h-11 items-center rounded-full border border-ink/15 px-5 text-sm font-medium text-ink/75 hover:bg-ink/5"
        >
          取消
        </Link>
      </div>
      <p className="text-xs text-ink/50">提交后由秘书处审核，审核结果将显示在会员中心。</p>
    </form>
  );
}
