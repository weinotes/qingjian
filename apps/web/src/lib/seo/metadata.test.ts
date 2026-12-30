/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { SeoDefaults, SiteConfig } from "@/lib/site";

import { buildPageMetadata, buildSiteMetadata } from "./metadata";

const site: SiteConfig = {
  type: "society",
  name: "示例学会",
  englishName: "EXAMPLE SOCIETY",
  slogan: "汇聚学界智慧",
  description: "学术性非营利组织",
  address: "北京市",
  email: "office@example.org",
  phone: "010-00000000",
  icp: "",
};

const seo: SeoDefaults = {
  title: "示例学会 — 汇聚学界智慧",
  description: "学术性非营利组织",
  keywords: ["学会", "会员管理"],
};

describe("SEO metadata helpers", () => {
  const originalBase = process.env.PUBLIC_BASE_URL;

  beforeEach(() => {
    process.env.PUBLIC_BASE_URL = "https://example.org/";
  });

  afterEach(() => {
    if (originalBase === undefined) delete process.env.PUBLIC_BASE_URL;
    else process.env.PUBLIC_BASE_URL = originalBase;
  });

  it("builds page metadata with canonical, Open Graph, Twitter and RSS alternate", () => {
    const meta = buildPageMetadata({
      site,
      title: "文章与公告 · 示例学会",
      description: "通知与动态",
      path: "/posts",
    });
    expect(meta.alternates).toEqual({
      canonical: "https://example.org/posts",
      types: { "application/rss+xml": "https://example.org/feed.xml" },
    });
    expect(meta.openGraph).toMatchObject({
      title: "文章与公告 · 示例学会",
      siteName: "示例学会",
      locale: "zh_CN",
      type: "website",
      url: "https://example.org/posts",
    });
    expect(meta.twitter).toMatchObject({ card: "summary_large_image" });
    const images = (meta.openGraph as { images?: { url: string }[] }).images;
    expect(images?.[0]?.url).toBe("https://example.org/og-image.png");
  });

  it("supports article metadata and robots overrides", () => {
    const meta = buildPageMetadata({
      site,
      title: "文章标题 · 示例学会",
      path: "/posts/demo",
      type: "article",
      imagePath: "/uploads/cover.png",
      publishedTime: "2026-01-01T00:00:00.000Z",
      modifiedTime: "2026-01-02T00:00:00.000Z",
      authors: ["张三"],
      robots: { index: false, follow: false },
    });
    expect(meta.openGraph).toMatchObject({
      type: "article",
      publishedTime: "2026-01-01T00:00:00.000Z",
      modifiedTime: "2026-01-02T00:00:00.000Z",
      authors: ["张三"],
    });
    expect(meta.robots).toEqual({ index: false, follow: false });
    const images = (meta.openGraph as { images?: { url: string }[] }).images;
    expect(images?.[0]?.url).toBe("https://example.org/uploads/cover.png");
  });

  it("provides site-wide defaults with metadataBase", () => {
    const meta = buildSiteMetadata(site, seo);
    expect(meta.metadataBase?.toString()).toBe("https://example.org/");
    expect(meta.title).toBe("示例学会 — 汇聚学界智慧");
    expect(meta.keywords).toEqual(["学会", "会员管理"]);
    expect(meta.openGraph).toMatchObject({ siteName: "示例学会", locale: "zh_CN" });
  });
});
