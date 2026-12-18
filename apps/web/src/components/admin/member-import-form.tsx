"use client";

import { useActionState } from "react";

import {
  importMembersCsv,
  type MemberImportState,
} from "@/lib/admin/member-import-actions";

const initialState: MemberImportState = {
  error: null,
  imported: 0,
  skipped: 0,
  messages: [],
  fileName: null,
};

export function MemberImportForm() {
  const [state, formAction, pending] = useActionState(importMembersCsv, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          type="file"
          name="file"
          required
          accept=".csv,text/csv"
          className="block w-full text-sm text-ink/75 file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:text-sm file:font-medium file:text-paper hover:file:bg-ink/90"
        />
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-paper transition-colors hover:bg-ink/90 disabled:opacity-60"
        >
          {pending ? "导入中…" : "开始导入"}
        </button>
      </div>
      <p className="text-xs leading-relaxed text-ink/55">
        按「会员编号」匹配已有会员档案并更新字段（姓名、会员类型、状态、单位、职务、研究领域、邮箱、电话、日期、备注）；不存在的编号会跳过。建议先点击页面上的「导出 CSV」，修改后再导入，单次最多 2000 行、2 MB。
      </p>

      {state.error ? (
        <p className="rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
          {state.error}
        </p>
      ) : null}
      {state.imported > 0 || state.skipped > 0 ? (
        <div className="rounded-xl bg-bamboo/10 px-4 py-3 text-sm text-ink/75" role="status">
          <p className="font-medium text-bamboo">
            {state.fileName ? `${state.fileName}：` : ""}成功更新 {state.imported} 条，跳过 {state.skipped} 条。
          </p>
          {state.messages.length > 0 ? (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-ink/65">
              {state.messages.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </form>
  );
}
