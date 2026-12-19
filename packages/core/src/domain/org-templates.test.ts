/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import {
  buildOrgSiteTemplateSeed,
  getDefaultOrgSiteTemplate,
  getOrgSiteTemplate,
  ORG_SITE_TEMPLATES,
} from "./org-templates";

describe("organisation site templates", () => {
  it("provides the Sichuan Mao poetry association as the default example", () => {
    const template = getDefaultOrgSiteTemplate();
    expect(template.id).toBe("sichuan-mao-poetry");
    expect(template.type).toBe("institute");
    expect(template.profile.name).toBe("四川省毛泽东诗词研究会");
    expect(template.profile.address).toBe("");
    expect(template.profile.email).toBe("");
    expect(template.profile.phone).toBe("");
  });

  it("ships editable, explicitly unverified content placeholders", () => {
    const template = getDefaultOrgSiteTemplate();
    expect(template.categories.map((item) => item.slug)).toEqual([
      "notices",
      "research",
      "poetry",
    ]);
    expect(template.pages.map((item) => item.slug)).toEqual([
      "intro",
      "organization",
      "charter",
      "join",
    ]);
    expect(template.pages.every((item) => item.content.includes("{{name}}"))).toBe(true);
  });

  it("seeds placeholder member types that stay closed until fees are confirmed", () => {
    const template = getDefaultOrgSiteTemplate();
    expect(template.memberTypes.map((item) => item.code)).toEqual([
      "individual",
      "collective",
      "honorary",
    ]);
    expect(template.memberTypes.every((item) => item.eligibilityNote.includes("待研究会确认"))).toBe(
      true,
    );
    expect(template.memberTypes.every((item) => item.durationMonths >= 1)).toBe(true);
    const seed = buildOrgSiteTemplateSeed(template, "测试研究会");
    expect(seed.memberTypes.map((item) => item.name)).toEqual(["个人会员", "团体会员", "荣誉会员"]);
    expect(seed.categories.length).toBeGreaterThan(0);
  });

  it("hydrates organisation names into seeded pages and SEO", () => {
    const template = getDefaultOrgSiteTemplate();
    const seed = buildOrgSiteTemplateSeed(template, "测试研究会");
    expect(seed.seo.title).toBe("测试研究会");
    expect(seed.seo.description).toContain("测试研究会官方网站");
    expect(seed.pages[0]?.content).toContain("测试研究会官方网站");
    expect(JSON.stringify(seed)).not.toContain("{{name}}");
  });

  it("returns undefined for unknown template ids", () => {
    expect(getOrgSiteTemplate("missing")).toBeUndefined();
    expect(ORG_SITE_TEMPLATES.length).toBeGreaterThan(0);
  });
});
