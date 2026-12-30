/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

export interface LlmsSite {
  name: string;
  englishName?: string;
  slogan?: string;
  description?: string;
  email?: string;
  phone?: string;
  address?: string;
  icp?: string;
}

export interface LlmsContent {
  site: LlmsSite;
  baseUrl: string;
  categories: { name: string; slug: string; description?: string | null }[];
  pages: { title: string; slug: string }[];
  posts: { title: string; slug: string; excerpt?: string | null }[];
  activities: { title: string; slug: string; summary?: string | null; startAt?: Date | null }[];
  papers: { title: string; slug: string; summary?: string | null }[];
  works?: { id: string; title: string; workType?: string; authorName?: string | null }[];
}

function oneLine(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

function formatDay(value: Date | null | undefined): string {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(value);
}

/** Builds an LLM-friendly site index (https://llmstxt.org/) from public content only. */
export function buildLlmsTxt(content: LlmsContent): string {
  const base = content.baseUrl.replace(/\/+$/, "");
  const { site } = content;
  const lines: string[] = [];
  lines.push(`# ${site.name}${site.englishName ? ` (${site.englishName})` : ""}`);
  lines.push("");
  const summary = [oneLine(site.description), oneLine(site.slogan)].filter(Boolean).join(" ");
  if (summary) {
    lines.push(`> ${summary}`);
    lines.push("");
  }
  lines.push(`站点地址：${base}/`);
  lines.push("语言：zh-CN");
  lines.push("说明：本文件仅索引已发布且公开的内容；会员专属内容、管理后台与个人数据不在索引范围内。");
  lines.push("");

  if (content.categories.length > 0) {
    lines.push("## 栏目");
    for (const item of content.categories) {
      const desc = oneLine(item.description);
      lines.push(`- [${item.name}](${base}/categories/${item.slug})${desc ? `：${desc}` : ""}`);
    }
    lines.push("");
  }

  if (content.pages.length > 0) {
    lines.push("## 机构信息与单页");
    for (const item of content.pages) {
      lines.push(`- [${item.title}](${base}/pages/${item.slug})`);
    }
    lines.push("");
  }

  if (content.posts.length > 0) {
    lines.push("## 最新文章与公告");
    for (const item of content.posts) {
      const excerpt = oneLine(item.excerpt);
      lines.push(`- [${item.title}](${base}/posts/${item.slug})${excerpt ? `：${excerpt}` : ""}`);
    }
    lines.push("");
  }

  if (content.activities.length > 0) {
    lines.push("## 学术活动");
    for (const item of content.activities) {
      const when = formatDay(item.startAt);
      const summaryText = oneLine(item.summary);
      const suffix = [when ? `时间：${when}` : "", summaryText].filter(Boolean).join("；");
      lines.push(`- [${item.title}](${base}/activities/${item.slug})${suffix ? `：${suffix}` : ""}`);
    }
    lines.push("");
  }

  if (content.papers.length > 0) {
    lines.push("## 征文与投稿");
    for (const item of content.papers) {
      const summaryText = oneLine(item.summary);
      lines.push(`- [${item.title}](${base}/papers/${item.slug})${summaryText ? `：${summaryText}` : ""}`);
    }
    lines.push("");
  }

  if (content.works && content.works.length > 0) {
    lines.push("## 会员作品");
    for (const item of content.works) {
      const author = oneLine(item.authorName);
      lines.push(`- [${item.title}](${base}/works/${item.id})${author ? `：${author}` : ""}`);
    }
    lines.push("");
  }

  lines.push("## 会员服务入口");
  lines.push(`- [会员申请](${base}/register)：注册账号后在线提交入会申请`);
  lines.push(`- [站内搜索](${base}/search)：检索文章、公告、单页、活动与征文`);
  lines.push(`- [站点地图](${base}/sitemap.xml) · [RSS](${base}/feed.xml)`);
  lines.push("");

  const contact = [site.email ? `邮箱 ${site.email}` : "", site.phone ? `电话 ${site.phone}` : "", site.address ? `地址 ${site.address}` : ""]
    .filter(Boolean)
    .join("；");
  if (contact || site.icp) {
    lines.push("## 联系信息");
    if (contact) lines.push(`- ${contact}`);
    if (site.icp) lines.push(`- ICP 备案：${site.icp}`);
    lines.push("");
  }

  return `${lines.join("\n").trim()}\n`;
}
