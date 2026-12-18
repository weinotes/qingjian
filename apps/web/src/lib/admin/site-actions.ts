"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { ORG_TYPES, setting } from "@qingjian/core";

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
});

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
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
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "表单填写有误，请检查后重试。", saved: false };
  }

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

  const now = new Date();
  await getDb()
    .insert(setting)
    .values({ key: "org.profile", value: profile, updatedBy: session.user.id, updatedAt: now })
    .onConflictDoUpdate({
      target: setting.key,
      set: { value: profile, updatedBy: session.user.id, updatedAt: now },
    });

  await writeAudit({
    actorId: session.user.id,
    action: "settings.update_org_profile",
    targetType: "setting",
    targetId: "org.profile",
    diff: { orgType: profile.type },
  });

  revalidatePath("/", "layout");
  return { error: null, saved: true };
}
