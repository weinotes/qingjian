/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata, Viewport } from "next";
import type { CSSProperties, ReactNode } from "react";

import { getOrgPreset, getThemePreset } from "@qingjian/core";

import { PwaInstallPrompt } from "@/components/pwa-install-prompt";
import { ServiceWorkerRegister } from "@/components/sw-register";
import { getSeoSettings, getSiteConfig, getThemeSettings } from "@/lib/site";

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
  themeColor: "#9E2A2B",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [site, theme] = await Promise.all([getSiteConfig(), getThemeSettings()]);
  const preset = getOrgPreset(site.type);
  const themePreset = getThemePreset(theme.preset);
  const accentStyle = {
    "--color-bamboo": preset.accent,
    "--color-paper": themePreset.paper,
    "--color-ink": themePreset.ink,
  } as CSSProperties;

  return (
    <html lang="zh-CN">
      <body
        className="min-h-dvh antialiased"
        data-org-type={site.type}
        style={accentStyle}
      >
        {theme.customCss ? (
          <style dangerouslySetInnerHTML={{ __html: theme.customCss }} />
        ) : null}
        {children}
        <ServiceWorkerRegister />
        <PwaInstallPrompt />
      </body>
    </html>
  );
}
