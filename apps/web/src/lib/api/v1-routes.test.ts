/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

const envFile = fileURLToPath(new URL("../../../../../.env", import.meta.url));
if (!process.env.DATABASE_URL && existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const { activity, callForPapers, eq, post, setting } = await import("@qingjian/core");
const { getDb } = await import("@/lib/db");
const { generateApiToken, hashApiToken } = await import("./token");
const metaRoute = await import("@/app/api/v1/meta/route");
const postsRoute = await import("@/app/api/v1/posts/route");
const postDetailRoute = await import("@/app/api/v1/posts/[slug]/route");
const papersRoute = await import("@/app/api/v1/papers/route");
const paperDetailRoute = await import("@/app/api/v1/papers/[slug]/route");
const activitiesRoute = await import("@/app/api/v1/activities/route");

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("Open API /api/v1 runtime contract", () => {
  const suffix = randomUUID().slice(0, 8);
  const token = generateApiToken();
  const ids = {
    publicPost: randomUUID(),
    memberPost: randomUUID(),
    draftPost: randomUUID(),
    openCall: randomUUID(),
    draftCall: randomUUID(),
    publishedActivity: randomUUID(),
    draftActivity: randomUUID(),
  };
  let originalTokenValue: unknown = null;
  let hadTokenRow = false;

  function authed(url: string): Request {
    return new Request(`http://localhost${url}`, {
      headers: { authorization: `Bearer ${token}` },
    });
  }

  beforeAll(async () => {
    const db = getDb();
    const existing = await db.select().from(setting).where(eq(setting.key, "api.token"));
    hadTokenRow = existing.length > 0;
    originalTokenValue = existing[0]?.value ?? null;
    await db
      .insert(setting)
      .values({
        key: "api.token",
        value: { hash: hashApiToken(token), prefix: token.slice(0, 10), revoked: false },
      })
      .onConflictDoUpdate({
        target: setting.key,
        set: { value: { hash: hashApiToken(token), prefix: token.slice(0, 10), revoked: false } },
      });

    const now = new Date();
    await db.insert(post).values([
      {
        id: ids.publicPost,
        title: "公开测试文章",
        slug: `openapi-public-${suffix}`,
        content: "# 公开标题",
        status: "published",
        visibility: "public",
        publishedAt: now,
      },
      {
        id: ids.memberPost,
        title: "会员专属测试文章",
        slug: `openapi-member-${suffix}`,
        content: "# 会员内容",
        status: "published",
        visibility: "member_only",
        publishedAt: now,
      },
      {
        id: ids.draftPost,
        title: "草稿测试文章",
        slug: `openapi-draft-${suffix}`,
        content: "# 草稿",
        status: "draft",
        visibility: "public",
      },
    ]);
    await db.insert(callForPapers).values([
      {
        id: ids.openCall,
        title: "公开征稿",
        slug: `openapi-call-open-${suffix}`,
        content: "## 征稿说明",
        status: "open",
      },
      {
        id: ids.draftCall,
        title: "草稿征稿",
        slug: `openapi-call-draft-${suffix}`,
        content: "## 草稿",
        status: "draft",
      },
    ]);
    await db.insert(activity).values([
      {
        id: ids.publishedActivity,
        title: "公开测试活动",
        slug: `openapi-act-pub-${suffix}`,
        status: "published",
      },
      {
        id: ids.draftActivity,
        title: "草稿测试活动",
        slug: `openapi-act-draft-${suffix}`,
        status: "draft",
      },
    ]);
  });

  afterAll(async () => {
    const db = getDb();
    for (const id of Object.values(ids)) {
      await db.delete(post).where(eq(post.id, id));
      await db.delete(callForPapers).where(eq(callForPapers.id, id));
      await db.delete(activity).where(eq(activity.id, id));
    }
    if (hadTokenRow) {
      await db.update(setting).set({ value: originalTokenValue }).where(eq(setting.key, "api.token"));
    } else {
      await db.delete(setting).where(eq(setting.key, "api.token"));
    }
  });

  it("rejects requests without a valid bearer token", async () => {
    const missing = await metaRoute.GET(new Request("http://localhost/api/v1/meta"));
    expect(missing.status).toBe(401);
    expect(await missing.json()).toEqual({ error: "unauthorized" });

    const wrong = await postsRoute.GET(
      new Request("http://localhost/api/v1/posts", {
        headers: { authorization: "Bearer qj_invalid_token" },
      }),
    );
    expect(wrong.status).toBe(401);

    const ok = await metaRoute.GET(authed("/api/v1/meta"));
    expect(ok.status).toBe(200);
    const body = (await ok.json()) as { data: { name: string } };
    expect(typeof body.data.name).toBe("string");
  });

  it("lists only published public posts and clamps paging", async () => {
    const response = await postsRoute.GET(authed("/api/v1/posts?limit=999&offset=-5"));
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      data: { slug: string }[];
      paging: { limit: number; offset: number };
    };
    expect(body.paging).toEqual({ limit: 50, offset: 0 });
    const slugs = body.data.map((item) => item.slug);
    expect(slugs).toContain(`openapi-public-${suffix}`);
    expect(slugs).not.toContain(`openapi-member-${suffix}`);
    expect(slugs).not.toContain(`openapi-draft-${suffix}`);
  });

  it("returns public post detail and hides member-only or draft posts", async () => {
    const ok = await postDetailRoute.GET(authed(`/api/v1/posts/openapi-public-${suffix}`), {
      params: Promise.resolve({ slug: `openapi-public-${suffix}` }),
    });
    expect(ok.status).toBe(200);
    const body = (await ok.json()) as {
      data: { contentMarkdown: string; contentHtml: string };
    };
    expect(body.data.contentMarkdown).toBe("# 公开标题");
    expect(body.data.contentHtml).toContain("<h1>公开标题</h1>");

    for (const slug of [`openapi-member-${suffix}`, `openapi-draft-${suffix}`]) {
      const hidden = await postDetailRoute.GET(authed(`/api/v1/posts/${slug}`), {
        params: Promise.resolve({ slug }),
      });
      expect(hidden.status).toBe(404);
    }
  });

  it("exposes open calls for papers and published activities only", async () => {
    const papers = await papersRoute.GET(authed("/api/v1/papers"));
    expect(papers.status).toBe(200);
    const paperSlugs = ((await papers.json()) as { data: { slug: string }[] }).data.map(
      (item) => item.slug,
    );
    expect(paperSlugs).toContain(`openapi-call-open-${suffix}`);
    expect(paperSlugs).not.toContain(`openapi-call-draft-${suffix}`);

    const draftDetail = await paperDetailRoute.GET(
      authed(`/api/v1/papers/openapi-call-draft-${suffix}`),
      { params: Promise.resolve({ slug: `openapi-call-draft-${suffix}` }) },
    );
    expect(draftDetail.status).toBe(404);

    const activities = await activitiesRoute.GET(authed("/api/v1/activities"));
    expect(activities.status).toBe(200);
    const activitySlugs = ((await activities.json()) as { data: { slug: string }[] }).data.map(
      (item) => item.slug,
    );
    expect(activitySlugs).toContain(`openapi-act-pub-${suffix}`);
    expect(activitySlugs).not.toContain(`openapi-act-draft-${suffix}`);
  });
});
