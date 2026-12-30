/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { isThemePresetId, normalizeCustomCss, ORG_TYPES, setting } from "@qingjian/core";

import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export interface SiteSettingsState {
  error: string | null;
  saved: boolean;
}

const optionalText = (max: number, message: string) => z.string().trim().max(max, message);

const siteSettingsSchema = z.object({
  orgType: z.enum(ORG_TYPES),
  orgName: z.string().trim().min(1, "请填写组织名称").max(80, "组织名称过长"),
  orgEnglishName: optionalText(120, "英文名称过长"),
  orgSlogan: optionalText(120, "标语过长"),
  orgDescription: optionalText(2000, "简介过长"),
  orgAddress: optionalText(200, "地址过长"),
  orgEmail: z.union([z.literal(""), z.string().trim().email("联系邮箱格式不正确")]),
  orgPhone: optionalText(60, "联系电话过长"),
  orgIcp: optionalText(80, "ICP 备案号过长"),
  seoTitle: z.string().trim().min(1, "请填写 SEO 标题").max(100, "SEO 标题过长"),
  seoDescription: optionalText(300, "SEO 描述过长"),
  seoKeywords: optionalText(400, "SEO 关键词过长"),
  bankAccountName: optionalText(120, "收款户名过长"),
  bankName: optionalText(120, "开户行名称过长"),
  bankAccountNo: optionalText(80, "银行账号过长"),
  renewalMinutes: optionalText(10, "续费订单超时设置无效"),
  admissionDays: optionalText(10, "入会订单超时设置无效"),
  eventDays: optionalText(10, "活动订单超时设置无效"),
});

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function parseKeywords(value: string): string[] {
  return [
    ...new Set(
      value
        .split(/[,，\n]/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}

export async function saveSiteSettings(
  _previous: SiteSettingsState,
  formData: FormData,
): Promise<SiteSettingsState> {
  const session = await requireAdmin("settings.manage");

  const parsed = siteSettingsSchema.safeParse({
    orgType: field(formData, "orgType"),
    orgName: field(formData, "orgName"),
    orgEnglishName: field(formData, "orgEnglishName"),
    orgSlogan: field(formData, "orgSlogan"),
    orgDescription: field(formData, "orgDescription"),
    orgAddress: field(formData, "orgAddress"),
    orgEmail: field(formData, "orgEmail"),
    orgPhone: field(formData, "orgPhone"),
    orgIcp: field(formData, "orgIcp"),
    seoTitle: field(formData, "seoTitle"),
    seoDescription: field(formData, "seoDescription"),
    seoKeywords: field(formData, "seoKeywords"),
    bankAccountName: field(formData, "bankAccountName"),
    bankName: field(formData, "bankName"),
    bankAccountNo: field(formData, "bankAccountNo"),
    renewalMinutes: field(formData, "renewalMinutes"),
    admissionDays: field(formData, "admissionDays"),
    eventDays: field(formData, "eventDays"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "表单填写有误，请检查后重试。", saved: false };
  }
  const keywords = parseKeywords(parsed.data.seoKeywords);
  if (keywords.length > 20 || keywords.some((keyword) => keyword.length > 40)) {
    return {
      error: "SEO 关键词最多填写 20 个，每个关键词不超过 40 个字符。",
      saved: false,
    };
  }

  const rawRenewalMinutes = (parsed.data.renewalMinutes ?? "").trim() || "60";
  const rawAdmissionDays = (parsed.data.admissionDays ?? "").trim() || "7";
  const rawEventDays = (parsed.data.eventDays ?? "").trim() || "3";
  const renewalMinutes = Number.parseInt(rawRenewalMinutes, 10);
  const admissionDays = Number.parseInt(rawAdmissionDays, 10);
  const eventDays = Number.parseInt(rawEventDays, 10);
  if (
    !/^\d+$/.test(rawRenewalMinutes) ||
    !/^\d+$/.test(rawAdmissionDays) ||
    !/^\d+$/.test(rawEventDays)
  ) {
    return { error: "订单超时时长须为正整数。", saved: false };
  }
  if (renewalMinutes < 5 || renewalMinutes > 1440) {
    return { error: "续费订单超时须在 5–1440 分钟之间。", saved: false };
  }
  if (admissionDays < 1 || admissionDays > 90) {
    return { error: "入会订单超时须在 1–90 天之间。", saved: false };
  }
  if (eventDays < 1 || eventDays > 90) {
    return { error: "活动报名订单超时须在 1–90 天之间。", saved: false };
  }
  const orderExpiry = { renewalMinutes, admissionDays, eventDays };

  const profile = {
    type: parsed.data.orgType,
    name: parsed.data.orgName,
    englishName: parsed.data.orgEnglishName,
    slogan: parsed.data.orgSlogan,
    description: parsed.data.orgDescription,
    address: parsed.data.orgAddress,
    email: parsed.data.orgEmail,
    phone: parsed.data.orgPhone,
    icp: parsed.data.orgIcp,
  };
  const seo = {
    title: parsed.data.seoTitle,
    description: parsed.data.seoDescription,
    keywords,
  };
  const bankTransfer = {
    accountName: parsed.data.bankAccountName,
    bankName: parsed.data.bankName,
    accountNo: parsed.data.bankAccountNo,
  };

  const directoryEnabled = formData.get("directoryEnabled") === "on";
  const rawCustomCss = field(formData, "customCss");
  if (rawCustomCss.length > 5000) {
    return { error: "自定义 CSS 不能超过 5000 个字符。", saved: false };
  }
  const themePresetRaw = field(formData, "themePreset");
  const theme = {
    preset: isThemePresetId(themePresetRaw) ? themePresetRaw : "classic",
    customCss: normalizeCustomCss(rawCustomCss),
  };
  const now = new Date();
  const db = getDb();
  await db.transaction(async (tx) => {
    await tx
      .insert(setting)
      .values({ key: "org.profile", value: profile, updatedBy: session.user.id, updatedAt: now })
      .onConflictDoUpdate({
        target: setting.key,
        set: { value: profile, updatedBy: session.user.id, updatedAt: now },
      });
    await tx
      .insert(setting)
      .values({ key: "site.seo", value: seo, updatedBy: session.user.id, updatedAt: now })
      .onConflictDoUpdate({
        target: setting.key,
        set: { value: seo, updatedBy: session.user.id, updatedAt: now },
      });
    await tx
      .insert(setting)
      .values({ key: "site.theme", value: theme, updatedBy: session.user.id, updatedAt: now })
      .onConflictDoUpdate({
        target: setting.key,
        set: { value: theme, updatedBy: session.user.id, updatedAt: now },
      });
    await tx
      .insert(setting)
      .values({
        key: "public.directory",
        value: { enabled: directoryEnabled },
        updatedBy: session.user.id,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: setting.key,
        set: { value: { enabled: directoryEnabled }, updatedBy: session.user.id, updatedAt: now },
      });
    await tx
      .insert(setting)
      .values({
        key: "payment.bank_transfer",
        value: bankTransfer,
        updatedBy: session.user.id,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: setting.key,
        set: { value: bankTransfer, updatedBy: session.user.id, updatedAt: now },
      });
    await tx
      .insert(setting)
      .values({
        key: "order.expiry",
        value: orderExpiry,
        updatedBy: session.user.id,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: setting.key,
        set: { value: orderExpiry, updatedBy: session.user.id, updatedAt: now },
      });
  });

  await writeAudit({
    actorId: session.user.id,
    action: "settings.update_org_profile",
    targetType: "setting",
    targetId: "org.profile",
    diff: {
      orgType: profile.type,
      seoTitle: seo.title,
      bankTransferConfigured: Boolean(bankTransfer.accountName || bankTransfer.accountNo),
      directoryEnabled,
      themePreset: theme.preset,
      orderExpiry,
    },
  });

  revalidatePath("/", "layout");
  return { error: null, saved: true };
}
