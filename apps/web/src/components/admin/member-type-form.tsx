/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import Link from "next/link";
import { useActionState } from "react";

import type { FormField } from "@qingjian/core/domain";
import { DEFAULT_MEMBERSHIP_APPLICATION_FIELDS } from "@qingjian/core/domain";

import { initialActionState } from "@/lib/admin/action-state";
import { saveMemberType } from "@/lib/member/actions";
import { FormFieldsEditor } from "@/components/admin/form-fields-editor";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const textareaClass =
  "mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm leading-relaxed outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const labelClass = "block text-sm font-medium text-ink/80";

export interface MemberTypeFormValues {
  id?: string;
  name: string;
  code: string;
  feeYuan: string;
  durationMonths: number;
  requiresApproval: boolean;
  isActive: boolean;
  sortOrder: number;
  eligibilityNote: string;
  fields: FormField[];
}

export function MemberTypeForm({ memberType }: { memberType?: MemberTypeFormValues }) {
  const [state, formAction, pending] = useActionState(saveMemberType, initialActionState);
  const values: MemberTypeFormValues = memberType ?? {
    name: "",
    code: "",
    feeYuan: "0",
    durationMonths: 12,
    requiresApproval: true,
    isActive: true,
    sortOrder: 0,
    eligibilityNote: "",
    fields: [...DEFAULT_MEMBERSHIP_APPLICATION_FIELDS],
  };

  return (
    <form action={formAction} className="space-y-5">
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="name">
            类型名称
          </label>
          <input
            id="name"
            name="name"
            required
            defaultValue={values.name}
            className={inputClass}
            placeholder="例如：普通会员"
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="code">
            标识 code（小写字母/数字/下划线）
          </label>
          <input
            id="code"
            name="code"
            required
            defaultValue={values.code}
            className={inputClass}
            placeholder="例如：standard"
          />
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        <div>
          <label className={labelClass} htmlFor="feeYuan">
            会费金额（元）
          </label>
          <input
            id="feeYuan"
            name="feeYuan"
            required
            inputMode="decimal"
            defaultValue={values.feeYuan}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="durationMonths">
            有效期（月）
          </label>
          <input
            id="durationMonths"
            name="durationMonths"
            type="number"
            min={1}
            max={120}
            required
            defaultValue={values.durationMonths}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="sortOrder">
            排序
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
      <div>
        <label className={labelClass} htmlFor="eligibilityNote">
          入会条件说明（章程依据，可选）
        </label>
        <textarea
          id="eligibilityNote"
          name="eligibilityNote"
          rows={2}
          defaultValue={values.eligibilityNote}
          className={textareaClass}
        />
      </div>
      <div className="flex flex-wrap items-center gap-6">
        <label className="flex items-center gap-2 text-sm text-ink/80">
          <input
            type="checkbox"
            name="requiresApproval"
            defaultChecked={values.requiresApproval}
            className="h-4 w-4 rounded border-ink/25 accent-bamboo"
          />
          入会申请需要秘书处审核
        </label>
        <label className="flex items-center gap-2 text-sm text-ink/80">
          <input
            type="checkbox"
            name="isActive"
            defaultChecked={values.isActive}
            className="h-4 w-4 rounded border-ink/25 accent-bamboo"
          />
          开放申请
        </label>
      </div>

      <FormFieldsEditor
        title="入会申请表单字段"
        description="访客提交入会申请时看到的字段。姓名必填且会写入会员档案；其余字段可增删改名，自定义字段会保留在申请材料中。"
        initialFields={values.fields}
        anchorKeys={["name"]}
      />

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
          href="/admin/member-types"
          className="inline-flex h-11 items-center rounded-full border border-ink/15 px-5 text-sm font-medium text-ink/75 hover:bg-ink/5"
        >
          取消
        </Link>
      </div>
    </form>
  );
}
