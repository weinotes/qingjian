/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import {
  articleJsonLd,
  breadcrumbJsonLd,
  eventJsonLd,
  organizationJsonLd,
  serializeJsonLd,
  webPageJsonLd,
  websiteJsonLd,
} from "./json-ld";

const site = {
  name: "示例学会",
  englishName: "EXAMPLE SOCIETY",
  slogan: "汇聚学界智慧",
  description: "学术性非营利组织",
  email: "office@example.org",
  phone: "010-00000000",
  address: "北京市海淀区示例路 1 号",
  url: "https://example.org",
  logoUrl: "https://example.org/icons/icon-512.png",
};

describe("JSON-LD builders", () => {
  it("builds Organization and WebSite with SearchAction", () => {
    const org = organizationJsonLd(site);
    expect(org["@type"]).toBe("Organization");
    expect(org.name).toBe("示例学会");
    expect(org.alternateName).toBe("EXAMPLE SOCIETY");
    expect(org.address).toMatchObject({
      "@type": "PostalAddress",
      streetAddress: "北京市海淀区示例路 1 号",
    });

    const web = websiteJsonLd(site);
    expect(web["@type"]).toBe("WebSite");
    expect(web.potentialAction).toMatchObject({
      "@type": "SearchAction",
      target: "https://example.org/search?q={search_term_string}",
    });
  });

  it("builds Article entries with dates, author and publisher", () => {
    const article = articleJsonLd({
      title: "测试文章",
      description: "摘要",
      url: "https://example.org/posts/demo",
      imageUrl: "https://example.org/uploads/cover.png",
      datePublished: new Date("2026-01-01T00:00:00Z"),
      dateModified: new Date("2026-01-02T00:00:00Z"),
      authorName: "张三",
      siteName: "示例学会",
      logoUrl: "https://example.org/icons/icon-512.png",
    });
    expect(article["@type"]).toBe("Article");
    expect(article.headline).toBe("测试文章");
    expect(article.datePublished).toBe("2026-01-01T00:00:00.000Z");
    expect(article.dateModified).toBe("2026-01-02T00:00:00.000Z");
    expect(article.author).toEqual({ "@type": "Person", name: "张三" });
    expect(article.publisher).toMatchObject({ "@type": "Organization", name: "示例学会" });
    expect(article.image).toEqual(["https://example.org/uploads/cover.png"]);
  });

  it("builds Event entries for offline/hybrid with offers and online locations", () => {
    const offline = eventJsonLd({
      title: "年会",
      summary: "年度学术年会",
      url: "https://example.org/activities/annual",
      siteName: "示例学会",
      logoUrl: "https://example.org/icons/icon-512.png",
      coverUrl: null,
      mode: "hybrid",
      location: "北京会议中心",
      startAt: new Date("2026-05-01T09:00:00+08:00"),
      endAt: new Date("2026-05-02T17:00:00+08:00"),
      registrationStartAt: null,
      registrationEndAt: new Date("2026-04-20T23:59:00+08:00"),
      feeAmount: 20000,
      status: "published",
    });
    expect(offline["@type"]).toBe("Event");
    expect(offline.eventAttendanceMode).toBe("https://schema.org/MixedEventAttendanceMode");
    expect(offline.location).toMatchObject({ "@type": "Place", name: "北京会议中心" });
    expect(offline.offers).toMatchObject({
      "@type": "Offer",
      price: "200.00",
      priceCurrency: "CNY",
    });

    const online = eventJsonLd({
      title: "线上讲座",
      url: "https://example.org/activities/webinar",
      siteName: "示例学会",
      logoUrl: "https://example.org/icons/icon-512.png",
      mode: "online",
      location: null,
      feeAmount: 0,
      status: "published",
    });
    expect(online.eventAttendanceMode).toBe("https://schema.org/OnlineEventAttendanceMode");
    expect(online.location).toEqual({
      "@type": "VirtualLocation",
      url: "https://example.org/activities/webinar",
    });
    expect(online.offers).toBeUndefined();
  });

  it("builds BreadcrumbList and WebPage nodes", () => {
    const crumbs = breadcrumbJsonLd([
      { name: "首页", url: "https://example.org/" },
      { name: "文章与公告", url: "https://example.org/posts" },
    ]);
    expect(crumbs.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "首页", item: "https://example.org/" },
      {
        "@type": "ListItem",
        position: 2,
        name: "文章与公告",
        item: "https://example.org/posts",
      },
    ]);

    const pageNode = webPageJsonLd({
      name: "关于我们",
      description: "简介",
      url: "https://example.org/pages/about",
      siteName: "示例学会",
      siteUrl: "https://example.org",
    });
    expect(pageNode["@type"]).toBe("WebPage");
    expect(pageNode.isPartOf).toMatchObject({ "@type": "WebSite", url: "https://example.org" });
  });

  it("escapes markup sequences when serializing for inline scripts", () => {
    const serialized = serializeJsonLd({ name: "</script><script>alert(1)</script>" });
    expect(serialized).not.toContain("</script>");
    expect(serialized).toContain("\\u003c/script>");
  });
});
