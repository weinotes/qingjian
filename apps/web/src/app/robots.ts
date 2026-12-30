/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { MetadataRoute } from "next";

const PRIVATE_PATHS = [
  "/admin",
  "/member",
  "/account",
  "/checkin",
  "/verify",
  "/setup",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/api",
];

const AI_CRAWLERS = [
  "GPTBot",
  "ChatGPT-User",
  "ClaudeBot",
  "anthropic-ai",
  "PerplexityBot",
  "Google-Extended",
  "CCBot",
  "Bytespider",
  "Applebot-Extended",
  "Amazonbot",
  "meta-externalagent",
  "cohere-ai",
];

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.PUBLIC_BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  const aiCrawlersAllowed =
    (process.env.SEO_AI_CRAWLERS ?? "allow").trim().toLowerCase() !== "disallow";
  const rules: MetadataRoute.Robots["rules"] = [
    { userAgent: "*", allow: "/", disallow: PRIVATE_PATHS },
    aiCrawlersAllowed
      ? { userAgent: AI_CRAWLERS, allow: "/", disallow: PRIVATE_PATHS }
      : { userAgent: AI_CRAWLERS, disallow: "/" },
  ];
  return {
    rules,
    sitemap: `${base}/sitemap.xml`,
  };
}
