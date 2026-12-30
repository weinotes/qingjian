/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { desc, eq, media, member, memberAttachment, memberType } from "@qingjian/core";

import { ProfileForm } from "@/components/member/profile-form";
import { DeleteAccountForm } from "@/components/account/delete-account-form";
import { getDb } from "@/lib/db";
import { deleteOwnAttachmentAction, uploadOwnAttachmentAction } from "@/lib/member/actions";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "个人资料 · 青简会员中心" };

const attachmentErrors: Record<string, string> = {
  attachment_file: "附件上传失败：仅支持 5 MB 以内的图片或 PDF 文件。",
  attachment_limit: "证明材料最多保留 5 份，请先删除旧附件后再上传。",
};

export default async function MemberProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ updated?: string; error?: string }>;
}) {
  const user = await requireUser();
  const { updated, error } = await searchParams;
  const db = getDb();
  const rows = await db
    .select({ member, typeName: memberType.name })
    .from(member)
    .leftJoin(memberType, eq(member.memberTypeId, memberType.id))
    .where(eq(member.userId, user.id));
  const record = rows[0];
  if (!record) redirect("/member");

  const attachments = await db
    .select({
      id: memberAttachment.id,
      label: memberAttachment.label,
      createdAt: memberAttachment.createdAt,
      filename: media.filename,
      storageKey: media.storageKey,
      size: media.size,
    })
    .from(memberAttachment)
    .innerJoin(media, eq(memberAttachment.mediaId, media.id))
    .where(eq(memberAttachment.userId, user.id))
    .orderBy(desc(memberAttachment.createdAt));

  return (
    <div className="max-w-2xl">
      <h1 className="font-serif-cn text-2xl font-bold">个人资料</h1>
      <p className="mt-1.5 text-sm text-ink/60">
        会员编号 {record.member.memberNo ?? "尚未分配"} · {record.typeName ?? "会员"} · 修改后将同步到会员档案。
      </p>

      {updated === "attachment" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">证明材料已上传。</p>
      ) : null}
      {updated === "attachment_deleted" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo">证明材料已删除。</p>
      ) : null}
      {error ? (
        <p className="mt-4 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
          {attachmentErrors[error] ?? "操作失败，请稍后重试。"}
        </p>
      ) : null}

      <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
        <ProfileForm
          profile={{
            name: record.member.name,
            organization: record.member.organization ?? "",
            title: record.member.title ?? "",
            researchField: record.member.researchField ?? "",
            phone: record.member.phone ?? "",
            email: record.member.email ?? user.email,
          }}
        />
      </div>

      <section className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
        <h2 className="font-serif-cn text-lg font-bold">证明材料</h2>
        <p className="mt-1 text-xs text-ink/55">
          可上传会员证、职称证明、单位推荐信等图片或 PDF（单文件 5 MB 以内，最多保留 5 份），供秘书处审核参考。
        </p>

        {attachments.length > 0 ? (
          <ul className="mt-4 space-y-2 text-sm">
            {attachments.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink/10 bg-paper/60 px-3 py-2"
              >
                <span className="min-w-0">
                  <span className="rounded-full bg-ink/5 px-2 py-0.5 text-xs text-ink/60">{item.label ?? "证明材料"}</span>{" "}
                  <a
                    className="text-bamboo underline"
                    href={`/uploads/${item.storageKey}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {item.filename}
                  </a>
                  <span className="ml-2 text-xs text-ink/45">
                    {(item.size / 1024).toFixed(0)} KB · {item.createdAt.toLocaleDateString("zh-CN")}
                  </span>
                </span>
                <form action={deleteOwnAttachmentAction}>
                  <input type="hidden" name="id" value={item.id} />
                  <button
                    type="submit"
                    className="rounded-full border border-cinnabar/30 px-3 py-1 text-xs font-medium text-cinnabar hover:bg-cinnabar/10"
                  >
                    删除
                  </button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-ink/55">尚未上传证明材料。</p>
        )}

        <form action={uploadOwnAttachmentAction} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-ink/55">
            材料名称（可选）
            <input
              name="label"
              maxLength={80}
              placeholder="例如：职称证书"
              className="mt-1 h-10 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm text-ink outline-none focus:border-bamboo"
            />
          </label>
          <label className="text-xs text-ink/55">
            选择文件（图片或 PDF）
            <input
              name="file"
              type="file"
              required
              accept="image/*,application/pdf"
              className="mt-1 block w-full text-sm text-ink/70 file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-ink/10 file:px-4 file:py-1.5 file:text-sm file:font-medium file:text-ink hover:file:bg-ink/15"
            />
          </label>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
            >
              上传证明材料
            </button>
          </div>
        </form>
      </section>

      <section className="mt-6 rounded-2xl border border-cinnabar/20 bg-cinnabar/5 p-6">
        <h2 className="font-serif-cn text-lg font-bold text-cinnabar">注销账号</h2>
        <p className="mt-1 text-xs leading-relaxed text-ink/60">
          注销后将永久删除登录账号、入会申请记录、站内通知、活动报名与征文投稿记录及已上传的证明材料；会员档案会被保留并解除账号绑定，供秘书处历史留存。
          管理员账号需先移除后台角色。此操作不可恢复，请谨慎操作。
        </p>
        <div className="mt-4">
          <DeleteAccountForm />
        </div>
      </section>
    </div>
  );
}
