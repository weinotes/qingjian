/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import {
  HOME_SECTION_IDS,
  ORG_PRESETS,
  ORG_TYPES,
  buildPresetPages,
  buildPresetSeed,
  getOrgPreset,
  isOrgType,
} from "./org";

describe("org presets", () => {
  it("defines a preset for every org type", () => {
    for (const type of ORG_TYPES) {
      expect(getOrgPreset(type).type).toBe(type);
    }
  });

  it("validates org type values", () => {
    expect(isOrgType("society")).toBe(true);
    expect(isOrgType("association")).toBe(true);
    expect(isOrgType("institute")).toBe(true);
    expect(isOrgType("other")).toBe(true);
    expect(isOrgType("club")).toBe(false);
    expect(isOrgType(null)).toBe(false);
  });

  it("uses distinct terminology and accent per main type", () => {
    const terms = ORG_TYPES.slice(0, 3).map((type) => ORG_PRESETS[type].terms.shortName);
    expect(terms).toEqual(["学会", "协会", "研究会"]);
    const accents = ORG_TYPES.slice(0, 3).map((type) => ORG_PRESETS[type].accent);
    expect(new Set(accents).size).toBe(3);
  });

  it("places every home section exactly once", () => {
    for (const type of ORG_TYPES) {
      const sections = ORG_PRESETS[type].homeSections;
      const ids = sections.map((section) => section.id).sort();
      expect(ids).toEqual([...HOME_SECTION_IDS].sort());
      expect(sections.filter((section) => section.area === "main").length).toBe(3);
      expect(sections.filter((section) => section.area === "aside").length).toBe(3);
    }
  });

  it("varies home section order by org type", () => {
    const mainOrder = (type: (typeof ORG_TYPES)[number]) =>
      ORG_PRESETS[type].homeSections
        .filter((section) => section.area === "main")
        .map((section) => section.id);
    expect(mainOrder("society")).toEqual(["notices", "activities", "news"]);
    expect(mainOrder("association")).toEqual(["notices", "news", "activities"]);
    expect(mainOrder("institute")).toEqual(["activities", "notices", "news"]);
  });

  it("seeds categories leading with notices and type-specific labels", () => {
    const seed = buildPresetSeed("association", "测试协会");
    expect(seed.categories.map((item) => item.slug)).toEqual(["notices", "news", "industry"]);
    expect(seed.categories[0]?.name).toBe("通知公告");
    expect(seed.categories[1]?.name).toBe("协会动态");
  });

  it("builds default pages with org name and slogan interpolated", () => {
    const pages = buildPresetPages("institute", "测试研究会", "求真 · 致远");
    expect(pages.map((item) => item.slug)).toEqual(["intro", "charter", "organization"]);
    expect(pages[0]?.title).toBe("研究会简介");
    expect(pages[0]?.content).toContain("测试研究会");
    expect(pages[0]?.content).toContain("求真 · 致远");
    expect(pages[1]?.content).toContain("第一章　总则");
    expect(pages[2]?.title).toBe("组织机构");
  });

  it("falls back to preset slogan when none is provided", () => {
    const pages = buildPresetPages("society", "示例学会");
    expect(pages[0]?.content).toContain(ORG_PRESETS.society.profile.slogan);
  });
});
