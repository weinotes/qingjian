/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  OrgProfileDefaults,
  OrgType,
  PresetCategory,
  PresetMemberTypeSeed,
  PresetPageSeed,
} from "./org";

export interface OrgSiteTemplate {
  id: string;
  label: string;
  hint: string;
  type: OrgType;
  profile: OrgProfileDefaults;
  seoDescription: string;
  seoKeywords: readonly string[];
  categories: readonly PresetCategory[];
  pages: readonly PresetPageSeed[];
  memberTypes: readonly PresetMemberTypeSeed[];
}

export interface OrgSiteTemplateSeed {
  categories: PresetCategory[];
  pages: PresetPageSeed[];
  memberTypes: PresetMemberTypeSeed[];
  seo: {
    title: string;
    description: string;
    keywords: string[];
  };
}

export const ORG_SITE_TEMPLATES: readonly OrgSiteTemplate[] = [
  {
    id: "sichuan-mao-poetry",
    label: "四川省毛泽东诗词研究会",
    hint: "研究会官网模板，预置通知公告、研究动态、诗词园地、会员服务与活动报名入口。",
    type: "institute",
    profile: {
      name: "四川省毛泽东诗词研究会",
      englishName: "SICHUAN MAO ZEDONG POETRY RESEARCH ASSOCIATION",
      slogan: "研究毛泽东诗词 · 传承诗词文化",
      description:
        "四川省毛泽东诗词研究会官方网站，用于发布研究会通知公告、研究动态、诗词活动与会员服务信息。正式简介请以研究会审定内容为准。",
      address: "",
      email: "",
      phone: "",
      icp: "",
    },
    seoDescription:
      "{{name}}官方网站，发布通知公告、研究动态、诗词活动、会员服务与入会信息。",
    seoKeywords: ["四川省毛泽东诗词研究会", "毛泽东诗词", "诗词研究", "学术活动", "会员服务"],
    categories: [
      {
        slug: "notices",
        name: "通知公告",
        description: "研究会通知、公告与公示信息",
        sortOrder: 1,
      },
      {
        slug: "research",
        name: "研究动态",
        description: "毛泽东诗词研究、学术交流与工作动态",
        sortOrder: 2,
      },
      {
        slug: "poetry",
        name: "诗词园地",
        description: "毛泽东诗词赏析、研究文章与诗词作品",
        sortOrder: 3,
      },
    ],
    pages: [
      {
        slug: "intro",
        title: "研究会简介",
        content: [
          "{{name}}官方网站简介页面。",
          "本页为系统初始化占位内容，尚未作为正式简介发布。请在管理后台根据研究会章程、登记信息和经审定的公开资料补充成立背景、宗旨、业务范围与联系方式。",
          "（请以研究会最终审定文本替换本段内容。）",
        ].join("\n\n"),
      },
      {
        slug: "organization",
        title: "组织机构",
        content: [
          "{{name}}组织机构页面。",
          "会员大会、理事会、秘书处及负责人名单尚未录入。请在获得研究会正式确认后，在管理后台「单页」中维护，避免公开未经确认的人员信息。",
        ].join("\n\n"),
      },
      {
        slug: "charter",
        title: "研究会章程",
        content: [
          "{{name}}章程页面。",
          "正式章程尚未导入。请将经会员大会审议通过的章程全文发布到本页，并注明通过日期与修订记录。",
        ].join("\n\n"),
      },
      {
        slug: "join",
        title: "入会指南",
        content: [
          "{{name}}入会指南页面。",
          "入会条件、会员类别、会费标准、申请材料与审核流程尚未确认。请由秘书处提供正式说明后替换本页内容。",
          "访客可先通过「入会申请」提交基本信息，秘书处将按研究会实际政策审核。",
        ].join("\n\n"),
      },
    ],
    memberTypes: [
      {
        code: "individual",
        name: "个人会员",
        feeYuan: 200,
        durationMonths: 12,
        eligibilityNote: "占位标准，额度与期限待研究会确认后启用。",
      },
      {
        code: "collective",
        name: "团体会员",
        feeYuan: 1000,
        durationMonths: 12,
        eligibilityNote: "占位标准，额度、期限与代表人规则待研究会确认后启用。",
      },
      {
        code: "honorary",
        name: "荣誉会员",
        feeYuan: 0,
        durationMonths: 60,
        eligibilityNote: "占位设置，是否免缴会费与任期长短待研究会确认后启用。",
      },
    ],
  },
];

function hydrate(value: string, orgName: string): string {
  return value.replaceAll("{{name}}", orgName);
}

export function getOrgSiteTemplate(id: string | undefined): OrgSiteTemplate | undefined {
  return ORG_SITE_TEMPLATES.find((template) => template.id === id);
}

export function getDefaultOrgSiteTemplate(): OrgSiteTemplate {
  const first = ORG_SITE_TEMPLATES[0];
  if (!first) throw new Error("No organisation site templates configured");
  return first;
}

export function buildOrgSiteTemplateSeed(
  template: OrgSiteTemplate,
  orgName: string,
): OrgSiteTemplateSeed {
  const resolvedName = orgName.trim() || template.profile.name;
  return {
    categories: template.categories.map((item) => ({
      ...item,
      name: hydrate(item.name, resolvedName),
      description: hydrate(item.description, resolvedName),
    })),
    pages: template.pages.map((item) => ({
      slug: item.slug,
      title: hydrate(item.title, resolvedName),
      content: hydrate(item.content, resolvedName),
    })),
    memberTypes: template.memberTypes.map((item) => ({
      ...item,
      name: hydrate(item.name, resolvedName),
      eligibilityNote: hydrate(item.eligibilityNote, resolvedName),
    })),
    seo: {
      title: resolvedName,
      description: hydrate(template.seoDescription, resolvedName),
      keywords: [...template.seoKeywords],
    },
  };
}
