/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { ORG_TYPES } from "@qingjian/core";

import { performSetup, SetupAlreadyInitializedError } from "./setup-service";

export interface SetupActionState {
  error: string | null;
}

const optionalText = (max: number, message: string) => z.string().trim().max(max, message).optional();

const setupSchema = z.object({
  templateId: z.string().trim().max(80).optional(),
  orgType: z.enum(ORG_TYPES),
  orgName: z.string().trim().min(1, "请填写组织名称").max(80, "组织名称过长"),
  orgEnglishName: optionalText(120, "英文名称过长"),
  orgSlogan: optionalText(120, "标语过长"),
  orgDescription: optionalText(2000, "简介过长"),
  orgAddress: optionalText(200, "地址过长"),
  orgEmail: z.union([z.literal(""), z.string().trim().email("联系邮箱格式不正确")]).optional(),
  orgPhone: optionalText(60, "联系电话过长"),
  orgIcp: optionalText(80, "ICP 备案号过长"),
  adminName: z.string().trim().min(1, "请填写管理员姓名").max(80, "姓名过长"),
  adminEmail: z.string().trim().email("请填写有效的管理员邮箱").max(200, "邮箱过长"),
  adminPassword: z.string().min(8, "管理员密码至少需要 8 位").max(200, "密码过长"),
});

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function completeSetup(
  _previous: SetupActionState,
  formData: FormData,
): Promise<SetupActionState> {
  const parsed = setupSchema.safeParse({
    templateId: field(formData, "templateId") || undefined,
    orgType: field(formData, "orgType"),
    orgName: field(formData, "orgName"),
    orgEnglishName: field(formData, "orgEnglishName"),
    orgSlogan: field(formData, "orgSlogan"),
    orgDescription: field(formData, "orgDescription"),
    orgAddress: field(formData, "orgAddress"),
    orgEmail: field(formData, "orgEmail"),
    orgPhone: field(formData, "orgPhone"),
    orgIcp: field(formData, "orgIcp"),
    adminName: field(formData, "adminName"),
    adminEmail: field(formData, "adminEmail"),
    adminPassword: field(formData, "adminPassword"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "表单填写有误，请检查后重试。" };
  }

  try {
    await performSetup({
      templateId: parsed.data.templateId,
      type: parsed.data.orgType,
      orgName: parsed.data.orgName,
      orgEnglishName: parsed.data.orgEnglishName,
      orgSlogan: parsed.data.orgSlogan,
      orgDescription: parsed.data.orgDescription,
      orgAddress: parsed.data.orgAddress,
      orgEmail: parsed.data.orgEmail,
      orgPhone: parsed.data.orgPhone,
      orgIcp: parsed.data.orgIcp,
      adminName: parsed.data.adminName,
      adminEmail: parsed.data.adminEmail,
      adminPassword: parsed.data.adminPassword,
    });
  } catch (error) {
    if (error instanceof SetupAlreadyInitializedError) {
      return { error: "系统已完成初始化，请直接登录。" };
    }
    console.error("Setup failed", error);
    return {
      error: "初始化失败：请确认数据库已迁移，且管理员邮箱尚未被注册，然后重试。",
    };
  }

  redirect("/login?setup=done");
}
