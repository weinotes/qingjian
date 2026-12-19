/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";

import {
  auditLog,
  buildOrgSiteTemplateSeed,
  category,
  DEFAULT_MEMBERSHIP_APPLICATION_FIELDS,
  desc,
  eq,
  getOrgSiteTemplate,
  memberType,
  ORG_SITE_TEMPLATES,
  page,
  setting,
  user,
  userRole,
  type OrgType,
} from "@qingjian/core";

import { getDb } from "../src/lib/db";

interface Args {
  templateId: string;
  orgName?: string;
  applyProfile: boolean;
}

function parseArgs(): Args | null {
  const raw = process.argv.slice(2);
  const args = raw[0] === "--" ? raw.slice(1) : raw;
  const templateId = args[0];
  if (!templateId) {
    console.error(
      `Usage: pnpm --filter @qingjian/web apply-template -- <templateId> [--org-name 名称] [--profile]\nAvailable: ${ORG_SITE_TEMPLATES.map((item) => item.id).join(", ")}`,
    );
    return null;
  }
  const orgNameIndex = args.indexOf("--org-name");
  return {
    templateId,
    orgName: orgNameIndex >= 0 ? args[orgNameIndex + 1] : undefined,
    applyProfile: args.includes("--profile"),
  };
}

async function main() {
  const args = parseArgs();
  if (!args) process.exit(1);
  const template = getOrgSiteTemplate(args.templateId);
  if (!template) {
    console.error(`Unknown template: ${args.templateId}`);
    process.exit(1);
  }

  const db = getDb();
  const adminRows = await db
    .select({ id: user.id })
    .from(user)
    .innerJoin(userRole, eq(userRole.userId, user.id))
    .where(eq(userRole.role, "super_admin"))
    .orderBy(desc(user.createdAt))
    .limit(1);
  const actorId = adminRows[0]?.id;
  if (!actorId) {
    console.error("No super_admin found. Run `pnpm --filter @qingjian/web init-admin` first.");
    process.exit(1);
  }

  const profileRows = await db.select().from(setting).where(eq(setting.key, "org.profile"));
  const profileValue = (profileRows[0]?.value ?? {}) as Record<string, unknown>;
  const currentName = typeof profileValue.name === "string" ? profileValue.name : "";
  const orgName = args.orgName?.trim() || template.profile.name;
  const seed = buildOrgSiteTemplateSeed(template, orgName);
  if (currentName && currentName !== orgName && !args.applyProfile) {
    console.warn(
      `提示：站点资料中的名称仍为「${currentName}」，与模板名称「${orgName}」不一致。需要一并更新请加 --profile 重跑。`,
    );
  }
  const created: string[] = [];
  const skipped: string[] = [];
  const now = new Date();

  await db.transaction(async (tx) => {
    for (const item of seed.categories) {
      const existing = await tx.select({ id: category.id }).from(category).where(eq(category.slug, item.slug));
      if (existing[0]) {
        skipped.push(`栏目 ${item.name}`);
        continue;
      }
      await tx.insert(category).values({
        id: randomUUID(),
        name: item.name,
        slug: item.slug,
        description: item.description,
        sortOrder: item.sortOrder,
        isVisible: true,
      });
      created.push(`栏目 ${item.name}`);
    }

    for (const item of seed.pages) {
      const existing = await tx.select({ id: page.id }).from(page).where(eq(page.slug, item.slug));
      if (existing[0]) {
        skipped.push(`单页 ${item.title}`);
        continue;
      }
      await tx.insert(page).values({
        id: randomUUID(),
        slug: item.slug,
        title: item.title,
        content: item.content,
        status: "published",
        updatedBy: actorId,
      });
      created.push(`单页 ${item.title}`);
    }

    for (const [index, item] of seed.memberTypes.entries()) {
      const existing = await tx.select({ id: memberType.id }).from(memberType).where(eq(memberType.code, item.code));
      if (existing[0]) {
        skipped.push(`会员类型 ${item.name}`);
        continue;
      }
      await tx.insert(memberType).values({
        id: randomUUID(),
        code: item.code,
        name: item.name,
        feeAmount: Math.round(item.feeYuan * 100),
        durationMonths: item.durationMonths,
        requiresApproval: true,
        eligibilityNote: item.eligibilityNote,
        formSchema: { fields: [...DEFAULT_MEMBERSHIP_APPLICATION_FIELDS] },
        // 占位会费标准未经确认前不对外开放申请。
        isActive: false,
        sortOrder: index + 1,
      });
      created.push(`会员类型 ${item.name}（未开放，待确认会费）`);
    }

    const existingSeo = await tx.select({ key: setting.key }).from(setting).where(eq(setting.key, "site.seo"));
    if (existingSeo[0]) {
      skipped.push("SEO 默认项");
    } else {
      await tx.insert(setting).values({ key: "site.seo", value: seed.seo, updatedBy: actorId, updatedAt: now });
      created.push("SEO 默认项");
    }

    if (args.applyProfile) {
      const nextProfile = {
        ...profileValue,
        type: template.type as OrgType,
        name: orgName,
        englishName: template.profile.englishName,
        slogan: template.profile.slogan,
        description: template.profile.description,
      };
      await tx
        .insert(setting)
        .values({ key: "org.profile", value: nextProfile, updatedBy: actorId, updatedAt: now })
        .onConflictDoUpdate({ target: setting.key, set: { value: nextProfile, updatedBy: actorId, updatedAt: now } });
      created.push("站点资料（名称/类型/标语）");
    }

    await tx.insert(auditLog).values({
      id: randomUUID(),
      actorId,
      action: "system.apply_template",
      targetType: "setting",
      targetId: "org.profile",
      diff: {
        templateId: template.id,
        created,
        skipped,
        applyProfile: args.applyProfile,
      },
    });
  });

  console.log(`模板 ${template.label}：新建 ${created.length} 项，跳过 ${skipped.length} 项。`);
  if (created.length > 0) console.log(`新增：${created.join("、")}`);
  if (skipped.length > 0) console.log(`已存在：${skipped.join("、")}`);
  console.log("提示：会员类型为占位会费标准，需研究会在「会员类型」中确认金额与期限后再开放申请。");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
