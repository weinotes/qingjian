import type { Metadata, Viewport } from "next";
import type { CSSProperties, ReactNode } from "react";

import { getOrgPreset } from "@qingjian/core";

import { ServiceWorkerRegister } from "@/components/sw-register";
import { getSeoSettings, getSiteConfig } from "@/lib/site";

import "./globals.css";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const [site, seo] = await Promise.all([getSiteConfig(), getSeoSettings()]);
  return {
    title: seo.title,
    description: seo.description,
    applicationName: site.name,
    manifest: "/manifest.webmanifest",
    alternates: {
      types: {
        "application/rss+xml": "/feed.xml",
      },
    },
    keywords: seo.keywords,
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
      title: site.name,
      statusBarStyle: "default",
    },
    openGraph: {
      title: seo.title,
      description: seo.description,
      type: "website",
    },
  };
}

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
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
