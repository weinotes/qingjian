import type { Metadata, Viewport } from "next";
import type { CSSProperties, ReactNode } from "react";

import { getOrgPreset } from "@qingjian/core";
import { brand } from "@qingjian/shared";

import { getSiteConfig } from "@/lib/site";

import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `${brand.nameZh} ${brand.name} — ${brand.taglineZh}`,
  description:
    "青简（Qingjian）是面向学会、协会、研究会等学术团体的开源 CMS：内容门户、会员管理、会费与活动报名，一体自托管。",
  applicationName: brand.fullName,
  manifest: "/manifest.webmanifest",
  alternates: {
    types: {
      "application/rss+xml": "/feed.xml",
    },
  },
  keywords: ["学会", "协会", "研究会", "学术团体", "CMS", "开源", "会员管理", "会费", "活动报名"],
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    title: brand.nameZh,
    statusBarStyle: "default",
  },
  openGraph: {
    title: `${brand.nameZh} ${brand.name} — ${brand.taglineZh}`,
    description: brand.sloganZh,
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0F3D3A",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const site = await getSiteConfig();
  const preset = getOrgPreset(site.type);
  const accentStyle = { "--color-bamboo": preset.accent } as CSSProperties;

  return (
    <html lang="zh-CN">
      <body
        className="min-h-dvh antialiased"
        data-org-type={site.type}
        style={accentStyle}
      >
        {children}
      </body>
    </html>
  );
}
