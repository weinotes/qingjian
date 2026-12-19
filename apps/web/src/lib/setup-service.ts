/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";

import {
  auditLog,
  buildOrgSiteTemplateSeed,
  buildPresetSeed,
  category,
  count,
  DEFAULT_MEMBERSHIP_APPLICATION_FIELDS,
  eq,
  getOrgPreset,
  getOrgSiteTemplate,
  memberType,
  page,
  setting,
  userRole,
  type OrgType,
} from "@qingjian/core";

import { getAuth } from "./auth";
import { getDb } from "./db";
import type { SiteConfig } from "./site";

export class SetupAlreadyInitializedError extends Error {
  constructor() {
    super("Setup has already been completed");
    this.name = "SetupAlreadyInitializedError";
  }
}

export interface SetupInput {
  templateId?: string;
  type: OrgType;
  orgName: string;
  orgEnglishName?: string;
  orgSlogan?: string;
  orgDescription?: string;
  orgAddress?: string;
  orgEmail?: string;
  orgPhone?: string;
  orgIcp?: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
}

export async function isSetupInitialized(): Promise<boolean> {
  const rows = await getDb()
    .select({ value: count() })
    .from(userRole)
    .where(eq(userRole.role, "super_admin"));
  return (rows[0]?.value ?? 0) > 0;
}

function trimmed(value: string | undefined): string {
  return value?.trim() ?? "";
}

export function buildSetupProfile(input: SetupInput): SiteConfig {
  const template = getOrgSiteTemplate(input.templateId);
  const preset = getOrgPreset(input.type);
  const profileDefaults = template?.profile ?? preset.profile;
  const orgName = trimmed(input.orgName) || profileDefaults.name;
  return {
    type: input.type,
    name: orgName,
    englishName: trimmed(input.orgEnglishName) || profileDefaults.englishName,
    slogan: trimmed(input.orgSlogan) || profileDefaults.slogan,
    description: trimmed(input.orgDescription) || profileDefaults.description,
    address: trimmed(input.orgAddress) || profileDefaults.address,
    email: trimmed(input.orgEmail) || profileDefaults.email,
    phone: trimmed(input.orgPhone) || profileDefaults.phone,
    icp: trimmed(input.orgIcp) || profileDefaults.icp,
  };
}

/**
 * Completes first-run installation: creates the super admin account, stores
 * the organisation profile and seeds the preset's default categories and pages.
 */
export async function performSetup(input: SetupInput): Promise<{ userId: string }> {
  const db = getDb();
  if (await isSetupInitialized()) {
    throw new SetupAlreadyInitializedError();
  }

  const profile = buildSetupProfile(input);
  const template = getOrgSiteTemplate(input.templateId);
  const seed = template
    ? buildOrgSiteTemplateSeed(template, profile.name)
    : { ...buildPresetSeed(input.type, profile.name, profile.slogan), seo: null, memberTypes: [] };

  const auth = getAuth();
  const result = await auth.api.signUpEmail({
    body: {
      email: input.adminEmail.trim().toLowerCase(),
      password: input.adminPassword,
      name: input.adminName.trim(),
    },
  });
  const userId = result.user.id;

  await db.transaction(async (tx) => {
    const admins = await tx
      .select({ value: count() })
      .from(userRole)
      .where(eq(userRole.role, "super_admin"));
    if ((admins[0]?.value ?? 0) > 0) {
      throw new SetupAlreadyInitializedError();
    }

    await tx.insert(userRole).values({
      id: randomUUID(),
      userId,
      role: "super_admin",
      createdBy: userId,
    });

    await tx
      .insert(setting)
      .values({
        key: "org.profile",
        value: profile,
        updatedBy: userId,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: setting.key,
        set: { value: profile, updatedBy: userId, updatedAt: new Date() },
      });

    if (seed.seo) {
      await tx
        .insert(setting)
        .values({
          key: "site.seo",
          value: seed.seo,
          updatedBy: userId,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: setting.key,
          set: { value: seed.seo, updatedBy: userId, updatedAt: new Date() },
        });
    }

    if (seed.categories.length > 0) {
      await tx
        .insert(category)
        .values(
          seed.categories.map((item) => ({
            id: randomUUID(),
            name: item.name,
            slug: item.slug,
            description: item.description,
            sortOrder: item.sortOrder,
            isVisible: true,
          })),
        )
        .onConflictDoNothing();
    }

    if (seed.pages.length > 0) {
      const baseTime = Date.now();
      await tx
        .insert(page)
        .values(
          seed.pages.map((item, index) => ({
            id: randomUUID(),
            slug: item.slug,
            title: item.title,
            content: item.content,
            status: "published" as const,
            updatedBy: userId,
            createdAt: new Date(baseTime + index),
          })),
        )
        .onConflictDoNothing();
    }

    if (seed.memberTypes.length > 0) {
      await tx
        .insert(memberType)
        .values(
          seed.memberTypes.map((item, index) => ({
            id: randomUUID(),
            code: item.code,
            name: item.name,
            feeAmount: Math.round(item.feeYuan * 100),
            durationMonths: item.durationMonths,
            requiresApproval: true,
            eligibilityNote: item.eligibilityNote,
            formSchema: { fields: [...DEFAULT_MEMBERSHIP_APPLICATION_FIELDS] },
            // 会费标准未经研究会确认前不对外开放申请，避免公开错误金额。
            isActive: false,
            sortOrder: index + 1,
          })),
        )
        .onConflictDoNothing();
    }

    await tx.insert(auditLog).values({
      id: randomUUID(),
      actorId: userId,
      action: "system.setup",
      targetType: "setting",
      targetId: "org.profile",
      diff: {
        orgType: profile.type,
        templateId: template?.id ?? null,
        categories: seed.categories.map((item) => item.slug),
        pages: seed.pages.map((item) => item.slug),
        memberTypes: seed.memberTypes.map((item) => item.code),
      },
    });
  });

  return { userId };
}
