/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { MetadataRoute } from "next";

import { brand } from "@qingjian/shared";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${brand.nameZh} ${brand.name} — ${brand.taglineZh}`,
    short_name: brand.nameZh,
    description:
      "面向学会、协会、研究会等学术团体的开源 CMS：内容门户、会员管理、会费与活动报名，一体自托管。",
    lang: "zh-CN",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f1e6",
    theme_color: "#9e2a2b",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
