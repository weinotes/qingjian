/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import { buildLlmsTxt } from "./llms";

describe("buildLlmsTxt", () => {
  it("renders site summary, public sections and links", () => {
    const text = buildLlmsTxt({
      site: {
        name: "示例学会",
        englishName: "EXAMPLE SOCIETY",
        slogan: "汇聚学界智慧",
        description: "学术性非营利组织",
        email: "office@example.org",
        icp: "京ICP备00000000号",
      },
      baseUrl: "https://example.org/",
      categories: [{ name: "通知公告", slug: "notices", description: "通知与公告" }],
      pages: [{ title: "研究会章程", slug: "charter" }],
      posts: [{ title: "年会通知", slug: "annual-2026", excerpt: "年会安排" }],
      activities: [
        {
          title: "学术年会",
          slug: "annual",
          summary: "年度会议",
          startAt: new Date("2026-05-01T01:00:00Z"),
        },
      ],
      papers: [{ title: "征文通知", slug: "call-2026", summary: "征稿中" }],
    });

    expect(text.startsWith("# 示例学会 (EXAMPLE SOCIETY)")).toBe(true);
    expect(text).toContain("> 学术性非营利组织 汇聚学界智慧");
    expect(text).toContain("- [通知公告](https://example.org/categories/notices)：通知与公告");
    expect(text).toContain("- [研究会章程](https://example.org/pages/charter)");
    expect(text).toContain("- [年会通知](https://example.org/posts/annual-2026)：年会安排");
    expect(text).toContain("- [学术年会](https://example.org/activities/annual)：时间：2026-05-01；年度会议");
    expect(text).toContain("- [征文通知](https://example.org/papers/call-2026)：征稿中");
    expect(text).toContain("ICP 备案：京ICP备00000000号");
    expect(text).toContain("仅索引已发布且公开的内容");
  });

  it("omits empty sections and normalizes missing base slash", () => {
    const text = buildLlmsTxt({
      site: { name: "示例学会" },
      baseUrl: "https://example.org",
      categories: [],
      pages: [],
      posts: [],
      activities: [],
      papers: [],
    });
    expect(text).not.toContain("## 栏目");
    expect(text).not.toContain("## 最新文章与公告");
    expect(text).toContain("站点地址：https://example.org/");
    expect(text).toContain("https://example.org/sitemap.xml");
  });
});
