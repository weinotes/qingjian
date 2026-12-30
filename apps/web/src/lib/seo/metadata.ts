/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";

import type { SeoDefaults, SiteConfig } from "@/lib/site";

export const DEFAULT_OG_IMAGE_PATH = "/og-image.png";
export const DEFAULT_OG_IMAGE_WIDTH = 1200;
export const DEFAULT_OG_IMAGE_HEIGHT = 630;

export function siteBaseUrl(): string {
  return (process.env.PUBLIC_BASE_URL?.trim() || "http://localhost:3000").replace(/\/+$/, "");
}

export function absoluteUrl(path: string, base: string = siteBaseUrl()): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export interface PageMetadataInput {
  site: SiteConfig;
  title: string;
  description?: string;
  path: string;
  keywords?: string[];
  imagePath?: string | null;
  type?: "website" | "article";
  publishedTime?: string | null;
  modifiedTime?: string | null;
  authors?: string[];
  robots?: Metadata["robots"];
}

export function buildPageMetadata(input: PageMetadataInput): Metadata {
  const base = siteBaseUrl();
  const url = absoluteUrl(input.path, base);
  const description = input.description ?? input.site.description;
  const imageUrl = absoluteUrl(input.imagePath || DEFAULT_OG_IMAGE_PATH, base);
  const openGraphBase = {
    title: input.title,
    description,
    url,
    siteName: input.site.name,
    locale: "zh_CN",
    images: [
      {
        url: imageUrl,
        width: DEFAULT_OG_IMAGE_WIDTH,
        height: DEFAULT_OG_IMAGE_HEIGHT,
        alt: input.site.name,
      },
    ],
  };
  const openGraph =
    input.type === "article"
      ? {
          ...openGraphBase,
          type: "article" as const,
          ...(input.publishedTime ? { publishedTime: input.publishedTime } : {}),
          ...(input.modifiedTime ? { modifiedTime: input.modifiedTime } : {}),
          ...(input.authors && input.authors.length > 0 ? { authors: input.authors } : {}),
        }
      : { ...openGraphBase, type: "website" as const };

  return {
    title: input.title,
    description,
    ...(input.keywords && input.keywords.length > 0 ? { keywords: input.keywords } : {}),
    alternates: {
      canonical: url,
      types: {
        "application/rss+xml": `${base}/feed.xml`,
      },
    },
    openGraph,
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description,
      images: [imageUrl],
    },
    ...(input.robots ? { robots: input.robots } : {}),
  };
}

/** Site-wide defaults used by the root layout metadata. */
export function buildSiteMetadata(site: SiteConfig, seo: SeoDefaults): Metadata {
  const base = siteBaseUrl();
  const imageUrl = absoluteUrl(DEFAULT_OG_IMAGE_PATH, base);
  return {
    metadataBase: new URL(`${base}/`),
    title: seo.title,
    description: seo.description,
    keywords: seo.keywords,
    openGraph: {
      title: seo.title,
      description: seo.description,
      url: base,
      siteName: site.name,
      locale: "zh_CN",
      type: "website",
      images: [
        {
          url: imageUrl,
          width: DEFAULT_OG_IMAGE_WIDTH,
          height: DEFAULT_OG_IMAGE_HEIGHT,
          alt: site.name,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: seo.title,
      description: seo.description,
      images: [imageUrl],
    },
  };
}
