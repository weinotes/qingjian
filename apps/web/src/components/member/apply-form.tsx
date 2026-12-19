/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import type { FormField } from "@qingjian/core";

import { initialActionState } from "@/lib/admin/action-state";
import { submitApplication } from "@/lib/member/actions";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const textareaClass =
  "mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm leading-relaxed outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const labelClass = "block text-sm font-medium text-ink/80";

export interface ApplyFormProps {
  memberTypes: {
    id: string;
    name: string;
    feeYuan: string;
    durationMonths: number;
    eligibilityNote: string | null;
    fields: FormField[];
  }[];
  defaults: { name: string; email: string };
}

function defaultValue(field: FormField, defaults: ApplyFormProps["defaults"]): string {
  if (field.key === "name") return defaults.name;
  if (field.key === "email") return defaults.email;
  return "";
}

function inputType(field: FormField): string {
  if (field.type === "tel") return "tel";
  if (field.type === "email") return "email";
  if (field.type === "number") return "number";
  return "text";
}

export function ApplyForm({ memberTypes, defaults }: ApplyFormProps) {
  const [state, formAction, pending] = useActionState(submitApplication, initialActionState);
  const [typeId, setTypeId] = useState(memberTypes[0]?.id ?? "");
  const activeType = memberTypes.find((type) => type.id === typeId) ?? memberTypes[0];

  return (
    <form action={formAction} className="space-y-5">
      <div>
        <label className={labelClass} htmlFor="memberTypeId">
          会员类型
        </label>
        <select
          id="memberTypeId"
          name="memberTypeId"
          required
          value={typeId}
          onChange={(event) => setTypeId(event.target.value)}
          className={inputClass}
        >
          {memberTypes.map((type) => (
            <option key={type.id} value={type.id}>
              {type.name}（会费 ¥{type.feeYuan} / {type.durationMonths} 个月）
            </option>
          ))}
        </select>
        {activeType?.eligibilityNote ? (
          <p className="mt-1.5 text-xs text-ink/55">入会条件：{activeType.eligibilityNote}</p>
        ) : null}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        {(activeType?.fields ?? []).map((field) => (
          <div key={field.key} className={field.type === "textarea" ? "sm:col-span-2" : undefined}>
            <label className={labelClass} htmlFor={`field-${field.key}`}>
              {field.label}
              {field.required ? <span className="ml-1 text-cinnabar">*</span> : null}
            </label>
            {field.type === "textarea" ? (
              <textarea
                id={`field-${field.key}`}
                name={`field_${field.key}`}
                rows={3}
                required={field.required}
                defaultValue={defaultValue(field, defaults)}
                className={textareaClass}
              />
            ) : field.type === "select" ? (
              <select
                id={`field-${field.key}`}
                name={`field_${field.key}`}
                required={field.required}
                defaultValue=""
                className={inputClass}
              >
                <option value="">请选择</option>
                {(field.options ?? []).map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id={`field-${field.key}`}
                name={`field_${field.key}`}
                type={inputType(field)}
                inputMode={field.type === "tel" ? "tel" : undefined}
                required={field.required}
                defaultValue={defaultValue(field, defaults)}
                className={inputClass}
              />
            )}
          </div>
        ))}
      </div>

      <div>
        <label className={labelClass} htmlFor="attachment">
          证明材料（可选，图片或 PDF，5 MB 以内）
        </label>
        <input
          id="attachment"
          name="attachment"
          type="file"
          accept="image/*,application/pdf"
          className="mt-1.5 block w-full text-sm text-ink/70 file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-ink/10 file:px-4 file:py-2 file:text-sm file:font-medium file:text-ink hover:file:bg-ink/15"
        />
        <p className="mt-1 text-xs text-ink/50">例如会员证、职称证明、单位推荐信等，审核时供秘书处查看。</p>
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
