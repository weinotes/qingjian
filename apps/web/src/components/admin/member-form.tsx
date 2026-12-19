/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import Link from "next/link";
import { useActionState } from "react";

import { initialActionState } from "@/lib/admin/action-state";
import { saveMember } from "@/lib/member/actions";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const textareaClass =
  "mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm leading-relaxed outline-none transition focus:border-bamboo focus:ring-2 focus:ring-bamboo/20";
const labelClass = "block text-sm font-medium text-ink/80";

export interface MemberFormValues {
  id: string;
  name: string;
  organization: string;
  title: string;
  researchField: string;
  email: string;
  phone: string;
  memberTypeId: string;
  branchId: string;
  status: "active" | "expired" | "suspended" | "resigned";
  validFrom: string;
  validUntil: string;
  remark: string;
  accountEmail: string | null;
}

export function MemberForm({
  member,
  memberTypes,
  branches = [],
}: {
  member: MemberFormValues;
  memberTypes: { id: string; name: string }[];
  branches?: { id: string; name: string; isActive: boolean }[];
}) {
  const [state, formAction, pending] = useActionState(saveMember, initialActionState);

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="id" value={member.id} />
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="name">
            姓名
          </label>
          <input id="name" name="name" required defaultValue={member.name} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="memberTypeId">
            会员类型
          </label>
          <select
            id="memberTypeId"
            name="memberTypeId"
            defaultValue={member.memberTypeId}
            className={inputClass}
          >
            {memberTypes.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="branchId">
            所属分支机构（可选）
          </label>
          <select id="branchId" name="branchId" defaultValue={member.branchId} className={inputClass}>
            <option value="">未分配</option>
            {branches
              .filter((item) => item.isActive || item.id === member.branchId)
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                  {item.isActive ? "" : "（已停用）"}
                </option>
              ))}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="organization">
            工作单位
          </label>
          <input
            id="organization"
            name="organization"
            defaultValue={member.organization}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="title">
            职称 / 职务
          </label>
          <input id="title" name="title" defaultValue={member.title} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="researchField">
            研究方向
          </label>
          <input
            id="researchField"
            name="researchField"
            defaultValue={member.researchField}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="phone">
            联系电话
          </label>
          <input id="phone" name="phone" defaultValue={member.phone} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="email">
            邮箱
          </label>
          <input id="email" name="email" type="email" defaultValue={member.email} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="status">
            状态
          </label>
          <select id="status" name="status" defaultValue={member.status} className={inputClass}>
            <option value="active">有效</option>
            <option value="expired">已过期</option>
            <option value="suspended">已暂停</option>
            <option value="resigned">已退会</option>
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="validFrom">
            有效期起（YYYY-MM-DD）
          </label>
          <input
            id="validFrom"
            name="validFrom"
            defaultValue={member.validFrom}
            className={inputClass}
            placeholder="缴费后自动写入"
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="validUntil">
            有效期止（YYYY-MM-DD）
          </label>
          <input
            id="validUntil"
            name="validUntil"
            defaultValue={member.validUntil}
            className={inputClass}
            placeholder="缴费后自动写入"
          />
        </div>
      </div>
      <div>
        <label className={labelClass} htmlFor="remark">
          秘书处备注
        </label>
        <textarea
          id="remark"
          name="remark"
          rows={3}
          defaultValue={member.remark}
          className={textareaClass}
        />
      </div>

      {member.accountEmail ? (
        <p className="rounded-xl bg-bamboo/10 px-4 py-2.5 text-xs text-ink/70">
          已绑定登录账号：{member.accountEmail}
        </p>
      ) : (
        <div>
          <label className={labelClass} htmlFor="bindUserEmail">
            绑定登录账号邮箱（可选）
          </label>
          <input
            id="bindUserEmail"
            name="bindUserEmail"
            type="email"
            className={inputClass}
            placeholder="该会员已注册的账号邮箱"
          />
          <p className="mt-1 text-xs text-ink/50">
            批量导入的存量会员没有登录账号，无法自助续费。待其注册账号后，在此填写注册邮箱即可建立关联。
          </p>
        </div>
      )}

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
          href="/admin/members"
          className="inline-flex h-11 items-center rounded-full border border-ink/15 px-5 text-sm font-medium text-ink/75 hover:bg-ink/5"
        >
          取消
        </Link>
      </div>
    </form>
  );
}
