/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";

import { hashPassword } from "better-auth/crypto";

import {
  DEFAULT_MEMBERSHIP_APPLICATION_FIELDS,
  DEFAULT_ACTIVITY_REGISTRATION_FIELDS,
  account,
  and,
  category,
  memberType,
  activity,
  post,
  eq,
  or,
  user,
  userRole,
} from "@qingjian/core";
import { getAuth } from "../src/lib/auth";
import { getDb } from "../src/lib/db";

const DEMO_USERNAME = "admin";
const DEMO_PASSWORD = "admin888";
const DEMO_EMAIL = "admin@example.org";
const DEMO_NAME = "系统管理员";
const DEMO_ADMIN_ONLY = process.argv.includes("--admin-only");

function addDays(days: number): Date {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}

function isLocalHostname(): boolean {
  const raw = process.env.APP_DOMAIN?.trim() || process.env.PUBLIC_BASE_URL?.trim() || "";
  if (!raw) return false;
  let host = raw;
  try {
    host = new URL(raw.includes("://") ? raw : `http://${raw}`).hostname;
  } catch {
    host = raw.replace(/^[a-z]+:\/\//i, "").split("/")[0] ?? "";
  }
  host = host.replace(/^\[|\]$/g, "").toLowerCase();
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

async function main() {
  const explicitlyAllowed = process.env.QINGJIAN_ALLOW_DEMO_ACCOUNT === "true";
  const localNonProduction = process.env.NODE_ENV !== "production" && isLocalHostname();
  if (!explicitlyAllowed && !localNonProduction) {
    console.error(
      "Refusing to create or reset the weak demo account outside local development. Set QINGJIAN_ALLOW_DEMO_ACCOUNT=true only for an isolated demo deployment, or point APP_DOMAIN at localhost.",
    );
    process.exit(1);
  }

  const db = getDb();
  const existingDemoRows = await db
    .select({ id: user.id })
    .from(user)
    .where(or(eq(user.username, DEMO_USERNAME), eq(user.email, DEMO_EMAIL)))
    .limit(1);
  let authorId = existingDemoRows[0]?.id;

  if (!authorId) {
    const result = await getAuth().api.signUpEmail({
      body: {
        email: DEMO_EMAIL,
        password: DEMO_PASSWORD,
        name: DEMO_NAME,
        username: DEMO_USERNAME,
      },
    });
    authorId = result.user.id;
    console.log(`Created demo administrator: ${DEMO_USERNAME}`);
  } else {
    const now = new Date();
    await db
      .update(user)
      .set({ username: DEMO_USERNAME, updatedAt: now })
      .where(eq(user.id, authorId));
    const passwordHash = await hashPassword(DEMO_PASSWORD);
    const credentialRows = await db
      .select({ id: account.id })
      .from(account)
      .where(and(eq(account.userId, authorId), eq(account.providerId, "credential")))
      .limit(1);
    if (credentialRows[0]) {
      await db
        .update(account)
        .set({ password: passwordHash, updatedAt: now })
        .where(eq(account.id, credentialRows[0].id));
    } else {
      await db.insert(account).values({
        id: randomUUID(),
        accountId: authorId,
        providerId: "credential",
        userId: authorId,
        password: passwordHash,
      });
    }
    console.log(`Reset demo administrator credentials: ${DEMO_USERNAME}`);
  }

  await db
    .insert(userRole)
    .values({
      id: randomUUID(),
      userId: authorId,
      role: "super_admin",
      createdBy: authorId,
    })
    .onConflictDoNothing();

  if (DEMO_ADMIN_ONLY) {
    console.log(`测试 Demo 管理员：用户名 ${DEMO_USERNAME}，密码 ${DEMO_PASSWORD}（仅用于本地/测试环境）`);
    return;
  }

  const created: string[] = [];
  const skipped: string[] = [];

  const types = [
    { name: "普通会员", code: "standard", feeAmount: 20000, durationMonths: 12, sortOrder: 1 },
    { name: "学生会员", code: "student", feeAmount: 5000, durationMonths: 12, sortOrder: 2 },
  ];
  for (const item of types) {
    const existing = await db.select({ id: memberType.id }).from(memberType).where(eq(memberType.code, item.code));
    if (existing[0]) {
      skipped.push(`会员类型 ${item.name}`);
      continue;
    }
    await db.insert(memberType).values({
      id: randomUUID(),
      ...item,
      requiresApproval: true,
      formSchema: { fields: [...DEFAULT_MEMBERSHIP_APPLICATION_FIELDS] },
      isActive: true,
    });
    created.push(`会员类型 ${item.name}`);
  }

  const categories = [
    { name: "通知公告", slug: "notices", description: "面向会员与公众的通知与公告", sortOrder: 1 },
    { name: "学会动态", slug: "news", description: "学术活动与工作进展", sortOrder: 2 },
  ];
  const categoryIds = new Map<string, string>();
  for (const item of categories) {
    const existing = await db.select({ id: category.id }).from(category).where(eq(category.slug, item.slug));
    if (existing[0]) {
      categoryIds.set(item.slug, existing[0].id);
      skipped.push(`栏目 ${item.name}`);
      continue;
    }
    const id = randomUUID();
    await db.insert(category).values({ id, ...item, isVisible: true });
    categoryIds.set(item.slug, id);
    created.push(`栏目 ${item.name}`);
  }

  const posts = [
    {
      title: "关于召开 2026 年学术年会的通知",
      slug: "annual-meeting-2026",
      categorySlug: "notices",
      excerpt: "年会定于下月举行，请各单位组织提交论文摘要。",
      content: [
        "## 会议安排",
        "本届学术年会将围绕学科建设与青年人才培养展开交流。",
        "- 报到时间：会议当天 08:30",
        "- 主报告：09:30 开始",
        "请参会代表于截止日期前提交论文摘要。",
      ].join("\n"),
      isPinned: true,
      visibility: "public" as const,
    },
    {
      title: "理事会常务会议纪要",
      slug: "council-meeting-2026",
      categorySlug: "news",
      excerpt: "审议通过年度工作计划与会员发展方案。",
      content: "会议审议并原则通过年度工作计划，要求秘书处抓好落实。",
      isPinned: false,
      visibility: "public" as const,
    },
    {
      title: "会员内部通讯（本期要点）",
      slug: "member-brief-2026",
      categorySlug: "news",
      excerpt: "仅对有效会员开放的内部通讯。",
      content: "本期汇总各专业委员会进展，供会员参考。",
      isPinned: false,
      visibility: "member_only" as const,
    },
  ];
  const now = new Date();
  for (const item of posts) {
    const existing = await db.select({ id: post.id }).from(post).where(eq(post.slug, item.slug));
    if (existing[0]) {
      skipped.push(`文章 ${item.title}`);
      continue;
    }
    await db.insert(post).values({
      id: randomUUID(),
      title: item.title,
      slug: item.slug,
      categoryId: categoryIds.get(item.categorySlug) ?? null,
      excerpt: item.excerpt,
      content: item.content,
      status: "published",
      visibility: item.visibility,
      isPinned: item.isPinned,
      publishedAt: now,
      authorId,
    });
    created.push(`文章 ${item.title}`);
  }

  const activitySlug = "annual-meeting-registration";
  const existingActivity = await db.select({ id: activity.id }).from(activity).where(eq(activity.slug, activitySlug));
  if (existingActivity[0]) {
    skipped.push("活动 学术年会报名");
  } else {
    await db.insert(activity).values({
      id: randomUUID(),
      slug: activitySlug,
      title: "2026 年学术年会报名",
      summary: "面向会员开放报名，名额有限，额满进入候补。",
      content: "本次会议采取线上与线下结合的方式，报名时请填写真实单位与联系方式。",
      mode: "hybrid",
      location: "学会报告厅 / 线上会议号将于报到前发送",
      startAt: addDays(30),
      endAt: addDays(31),
      registrationStartAt: addDays(-1),
      registrationEndAt: addDays(25),
      capacity: 100,
      waitlistEnabled: true,
      memberOnly: false,
      formSchema: { fields: [...DEFAULT_ACTIVITY_REGISTRATION_FIELDS] },
      status: "published",
      createdBy: authorId,
    });
    created.push("活动 学术年会报名");
  }

  console.log(`创建 ${created.length} 项：${created.join("、") || "无"}`);
  console.log(`跳过 ${skipped.length} 项（已存在）：${skipped.join("、") || "无"}`);
  console.log(`测试 Demo 管理员：用户名 ${DEMO_USERNAME}，密码 ${DEMO_PASSWORD}（仅用于本地/测试环境）`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
