/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

export interface JsonLdSite {
  name: string;
  englishName?: string;
  slogan?: string;
  description?: string;
  email?: string;
  phone?: string;
  address?: string;
  url: string;
  logoUrl: string;
}

export interface JsonLdBreadcrumb {
  name: string;
  url: string;
}

export interface JsonLdArticleInput {
  title: string;
  description?: string;
  url: string;
  imageUrl?: string | null;
  datePublished?: Date | string | null;
  dateModified?: Date | string | null;
  authorName?: string | null;
  siteName: string;
  logoUrl: string;
}

export interface JsonLdActivityInput {
  title: string;
  summary?: string | null;
  url: string;
  siteName: string;
  logoUrl: string;
  coverUrl?: string | null;
  mode: string;
  location?: string | null;
  startAt?: Date | string | null;
  endAt?: Date | string | null;
  registrationStartAt?: Date | string | null;
  registrationEndAt?: Date | string | null;
  feeAmount: number;
  status: string;
}

function iso(value: Date | string | null | undefined): string | undefined {
  if (!value) return undefined;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

export function organizationJsonLd(site: JsonLdSite): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: site.name,
    ...(site.englishName ? { alternateName: site.englishName } : {}),
    ...(site.slogan ? { slogan: site.slogan } : {}),
    ...(site.description ? { description: site.description } : {}),
    url: site.url,
    logo: site.logoUrl,
    ...(site.email ? { email: site.email } : {}),
    ...(site.phone ? { telephone: site.phone } : {}),
    ...(site.address
      ? {
          address: {
            "@type": "PostalAddress",
            streetAddress: site.address,
            addressCountry: "CN",
          },
        }
      : {}),
  };
}

export function websiteJsonLd(site: JsonLdSite): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: site.name,
    ...(site.englishName ? { alternateName: site.englishName } : {}),
    url: site.url,
    ...(site.description ? { description: site.description } : {}),
    inLanguage: "zh-CN",
    potentialAction: {
      "@type": "SearchAction",
      target: `${site.url}/search?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

export function breadcrumbJsonLd(items: readonly JsonLdBreadcrumb[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function articleJsonLd(input: JsonLdArticleInput): Record<string, unknown> {
  const published = iso(input.datePublished);
  const modified = iso(input.dateModified);
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: input.title,
    ...(input.description ? { description: input.description } : {}),
    ...(published ? { datePublished: published } : {}),
    ...(modified ? { dateModified: modified } : {}),
    mainEntityOfPage: { "@type": "WebPage", "@id": input.url },
    author: input.authorName
      ? { "@type": "Person", name: input.authorName }
      : { "@type": "Organization", name: input.siteName },
    publisher: {
      "@type": "Organization",
      name: input.siteName,
      logo: { "@type": "ImageObject", url: input.logoUrl },
    },
    ...(input.imageUrl ? { image: [input.imageUrl] } : {}),
    inLanguage: "zh-CN",
  };
}

const ATTENDANCE_MODE: Record<string, string> = {
  offline: "https://schema.org/OfflineEventAttendanceMode",
  online: "https://schema.org/OnlineEventAttendanceMode",
  hybrid: "https://schema.org/MixedEventAttendanceMode",
};

export function eventJsonLd(input: JsonLdActivityInput): Record<string, unknown> {
  const startDate = iso(input.startAt);
  const endDate = iso(input.endAt);
  const isOnline = input.mode === "online";
  const location = isOnline
    ? { "@type": "VirtualLocation", url: input.url }
    : {
        "@type": "Place",
        name: input.location || input.title,
        ...(input.location
          ? { address: { "@type": "PostalAddress", streetAddress: input.location } }
          : {}),
      };
  const registrationDeadline = iso(input.registrationEndAt);
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: input.title,
    ...(input.summary ? { description: input.summary } : {}),
    url: input.url,
    ...(startDate ? { startDate } : {}),
    ...(endDate ? { endDate } : {}),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode:
      ATTENDANCE_MODE[input.mode] ?? "https://schema.org/OfflineEventAttendanceMode",
    location,
    organizer: {
      "@type": "Organization",
      name: input.siteName,
      url: input.url,
      logo: input.logoUrl,
    },
    ...(input.coverUrl ? { image: [input.coverUrl] } : {}),
    ...(input.feeAmount > 0
      ? {
          offers: {
            "@type": "Offer",
            price: (input.feeAmount / 100).toFixed(2),
            priceCurrency: "CNY",
            availability: "https://schema.org/InStock",
            url: input.url,
            ...(registrationDeadline ? { validThrough: registrationDeadline } : {}),
          },
        }
      : {}),
    inLanguage: "zh-CN",
  };
}

export function webPageJsonLd(input: {
  name: string;
  description?: string | null;
  url: string;
  siteName: string;
  siteUrl: string;
}): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: input.name,
    ...(input.description ? { description: input.description } : {}),
    url: input.url,
    isPartOf: {
      "@type": "WebSite",
      name: input.siteName,
      url: input.siteUrl,
    },
    inLanguage: "zh-CN",
  };
}

/** Serializes JSON-LD safely for inline `<script>` embedding. */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
