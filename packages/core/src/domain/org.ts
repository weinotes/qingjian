/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

export const ORG_TYPES = ["society", "association", "institute", "other"] as const;

export type OrgType = (typeof ORG_TYPES)[number];

export function isOrgType(value: unknown): value is OrgType {
  return typeof value === "string" && (ORG_TYPES as readonly string[]).includes(value);
}

export const HOME_SECTION_IDS = [
  "notices",
  "activities",
  "news",
  "about",
  "memberServices",
  "contact",
] as const;

export type HomeSectionId = (typeof HOME_SECTION_IDS)[number];
export type HomeSectionArea = "main" | "aside";

export interface HomeSectionPlacement {
  id: HomeSectionId;
  area: HomeSectionArea;
}

export interface OrgTerms {
  /** 组织简称：学会 / 协会 / 研究会 / 机构 */
  shortName: string;
  /** 首页概况卡片标题 */
  profileTitle: string;
  /** 活动栏目与首页区块标题 */
  activityTitle: string;
  /** 动态栏目与首页区块标题 */
  newsTitle: string;
  /** 首页会员服务卡片说明 */
  memberServiceDescription: string;
}

export interface OrgProfileDefaults {
  name: string;
  englishName: string;
  slogan: string;
  description: string;
  address: string;
  email: string;
  phone: string;
  icp: string;
}

export interface PresetCategory {
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
}

export interface PresetMemberTypeSeed {
  code: string;
  name: string;
  feeYuan: number;
  durationMonths: number;
  eligibilityNote: string;
}

export interface OrgPreset {
  type: OrgType;
  /** 安装向导与系统设置里显示的类型名称 */
  label: string;
  /** 类型说明，帮助用户选择 */
  hint: string;
  /** 前台强调色，覆盖主题里的 bamboo 变量 */
  accent: string;
  terms: OrgTerms;
  profile: OrgProfileDefaults;
  categories: readonly PresetCategory[];
  homeSections: readonly HomeSectionPlacement[];
}

const NOTICE_CATEGORY: PresetCategory = {
  slug: "notices",
  name: "通知公告",
  description: "通知、公告与公示信息",
  sortOrder: 1,
};

function asideSections(order: readonly HomeSectionId[]): readonly HomeSectionPlacement[] {
  return order.map((id) => ({ id, area: "aside" }));
}

function mainSections(order: readonly HomeSectionId[]): readonly HomeSectionPlacement[] {
  return order.map((id) => ({ id, area: "main" }));
}

export const ORG_PRESETS: Record<OrgType, OrgPreset> = {
  society: {
    type: "society",
    label: "学会",
    hint: "学术性社会团体，突出通知公告、学术活动与学会动态。",
    accent: "#9e2a2b",
    terms: {
      shortName: "学会",
      profileTitle: "学会概况",
      activityTitle: "学术活动",
      newsTitle: "学会动态",
      memberServiceDescription: "在线提交入会申请、缴纳会费、报名学术活动，手机浏览器即可办理。",
    },
    profile: {
      name: "示例学会",
      englishName: "EXAMPLE ACADEMIC SOCIETY",
      slogan: "汇聚学界智慧 · 服务学术发展",
      description:
        "示例学会是由相关领域专家学者自愿组成的学术性、非营利性社会组织，致力于学术交流、人才培养与社会服务。",
      address: "北京市海淀区示例路 1 号",
      email: "office@example.org",
      phone: "010-00000000",
      icp: "",
    },
    categories: [
      NOTICE_CATEGORY,
      {
        slug: "news",
        name: "学会动态",
        description: "学会工作动态与新闻资讯",
        sortOrder: 2,
      },
    ],
    homeSections: [
      ...mainSections(["notices", "activities", "news"]),
      ...asideSections(["about", "memberServices", "contact"]),
    ],
  },
  association: {
    type: "association",
    label: "协会",
    hint: "行业性社会团体，突出协会动态、行业资讯与会员服务。",
    accent: "#8a2f3c",
    terms: {
      shortName: "协会",
      profileTitle: "协会概况",
      activityTitle: "协会活动",
      newsTitle: "协会动态",
      memberServiceDescription: "在线提交入会申请、缴纳会费、报名协会活动，手机浏览器即可办理。",
    },
    profile: {
      name: "示例协会",
      englishName: "EXAMPLE ASSOCIATION",
      slogan: "服务行业发展 · 凝聚会员力量",
      description:
        "示例协会是由相关行业企事业单位和个人自愿组成的行业性、非营利性社会组织，致力于行业自律、会员服务与产业发展。",
      address: "北京市海淀区示例路 1 号",
      email: "office@example.org",
      phone: "010-00000000",
      icp: "",
    },
    categories: [
      NOTICE_CATEGORY,
      {
        slug: "news",
        name: "协会动态",
        description: "协会工作动态与新闻资讯",
        sortOrder: 2,
      },
      {
        slug: "industry",
        name: "行业资讯",
        description: "行业政策、标准与市场资讯",
        sortOrder: 3,
      },
    ],
    homeSections: [
      ...mainSections(["notices", "news", "activities"]),
      ...asideSections(["memberServices", "about", "contact"]),
    ],
  },
  institute: {
    type: "institute",
    label: "研究会",
    hint: "研究性学术团体，突出学术会议、研究动态与学术成果。",
    accent: "#8f1f24",
    terms: {
      shortName: "研究会",
      profileTitle: "研究会概况",
      activityTitle: "学术会议",
      newsTitle: "研究动态",
      memberServiceDescription: "在线提交入会申请、缴纳会费、报名学术会议，手机浏览器即可办理。",
    },
    profile: {
      name: "示例研究会",
      englishName: "EXAMPLE RESEARCH INSTITUTE",
      slogan: "深耕学术研究 · 引领思想创新",
      description:
        "示例研究会是由相关领域专家学者自愿组成的研究性、非营利性学术团体，致力于理论研究、学术交流与成果转化。",
      address: "北京市海淀区示例路 1 号",
      email: "office@example.org",
      phone: "010-00000000",
      icp: "",
    },
    categories: [
      NOTICE_CATEGORY,
      {
        slug: "news",
        name: "研究动态",
        description: "研究会学术研究动态与新闻资讯",
        sortOrder: 2,
      },
      {
        slug: "results",
        name: "学术成果",
        description: "研究成果、报告与出版物",
        sortOrder: 3,
      },
    ],
    homeSections: [
      ...mainSections(["activities", "notices", "news"]),
      ...asideSections(["about", "memberServices", "contact"]),
    ],
  },
  other: {
    type: "other",
    label: "其他机构",
    hint: "适用于促进会、基金会等其他社会组织，使用通用术语与布局。",
    accent: "#9e2a2b",
    terms: {
      shortName: "机构",
      profileTitle: "机构概况",
      activityTitle: "活动",
      newsTitle: "机构动态",
      memberServiceDescription: "在线提交入会申请、缴纳会费、报名活动，手机浏览器即可办理。",
    },
    profile: {
      name: "示例学术机构",
      englishName: "EXAMPLE ORGANIZATION",
      slogan: "汇聚智慧 · 服务社会",
      description: "示例学术机构是致力于学术交流、研究与社会服务的非营利性机构。",
      address: "北京市海淀区示例路 1 号",
      email: "office@example.org",
      phone: "010-00000000",
      icp: "",
    },
    categories: [
      NOTICE_CATEGORY,
      {
        slug: "news",
        name: "机构动态",
        description: "机构工作动态与新闻资讯",
        sortOrder: 2,
      },
    ],
    homeSections: [
      ...mainSections(["notices", "activities", "news"]),
      ...asideSections(["about", "memberServices", "contact"]),
    ],
  },
};

export function getOrgPreset(type: OrgType): OrgPreset {
  return ORG_PRESETS[type];
}

export interface PresetPageSeed {
  slug: string;
  title: string;
  content: string;
}

export interface PresetSeed {
  categories: PresetCategory[];
  pages: PresetPageSeed[];
}

export function buildPresetPages(
  type: OrgType,
  orgName: string,
  slogan?: string,
): PresetPageSeed[] {
  const preset = getOrgPreset(type);
  const { shortName } = preset.terms;
  const tagline = slogan?.trim() || preset.profile.slogan;

  return [
    {
      slug: "intro",
      title: `${shortName}简介`,
      content: [
        `${orgName}（以下简称“本${shortName}”）是由相关领域专家学者及相关单位自愿组成的学术性、非营利性社会组织。`,
        `本${shortName}以“${tagline}”为宗旨，团结和组织广大会员，开展学术交流、理论研究、人才培养与社会服务。`,
        "主要业务范围：",
        "一、组织开展学术会议、专题研讨与学术交流活动；",
        "二、编辑出版学术资料，推广研究成果；",
        "三、开展会员服务、继续教育与人才培训；",
        "四、承接有关部门委托的相关工作。",
        "（本页为安装时自动生成的示例内容，请在管理后台「单页」中修改完善。）",
      ].join("\n\n"),
    },
    {
      slug: "charter",
      title: `${shortName}章程`,
      content: [
        "第一章　总则",
        `第一条　本${shortName}名称为${orgName}。`,
        `第二条　本${shortName}是由相关领域专家学者及相关单位自愿组成的学术性、非营利性社会组织。`,
        `第三条　本${shortName}的宗旨是：${tagline}。`,
        "第二章　业务范围",
        `第四条　本${shortName}的业务范围包括：学术交流、理论研究、科普宣传、会员服务、成果推广等。`,
        "第三章　会员",
        `第五条　申请加入本${shortName}的会员，须承认并遵守本${shortName}章程，自愿提出申请，经审核通过并按规定缴纳会费。`,
        `第六条　会员享有选举权、被选举权以及参加本${shortName}各项活动的权利，并应履行相应义务。`,
        "第四章　组织机构",
        `第七条　会员大会是本${shortName}的最高权力机构，负责制定和修改章程、选举和罢免理事、审议工作报告和财务报告。`,
        `第八条　理事会为会员大会的执行机构，在会员大会闭会期间领导本${shortName}开展日常工作；秘书处为日常办事机构。`,
        "第五章　附则",
        "第九条　本章程经会员大会审议通过之日起生效。",
        "（本页为安装时自动生成的章程框架，请在管理后台「单页」中替换为正式章程。）",
      ].join("\n\n"),
    },
    {
      slug: "organization",
      title: "组织机构",
      content: [
        "会员大会",
        `本${shortName}的最高权力机构是会员大会，负责审议章程、工作报告与财务报告，选举和罢免理事。`,
        "理事会",
        `理事会是会员大会的执行机构，在会员大会闭会期间领导本${shortName}开展日常工作，对会员大会负责。`,
        "秘书处",
        `秘书处是本${shortName}的日常办事机构，负责会员服务、活动组织、信息发布与财务管理等工作。`,
        "（请在管理后台「单页」中补充现任负责人、理事名单及分支机构信息。）",
      ].join("\n\n"),
    },
  ];
}

export function buildPresetSeed(type: OrgType, orgName: string, slogan?: string): PresetSeed {
  const preset = getOrgPreset(type);
  return {
    categories: preset.categories.map((item) => ({ ...item })),
    pages: buildPresetPages(type, orgName, slogan),
  };
}
