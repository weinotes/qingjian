/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import type { NextConfig } from "next";

function readJsonFile(fileUrl: URL): unknown {
  return JSON.parse(readFileSync(fileURLToPath(fileUrl), "utf8"));
}

const webPackage = readJsonFile(new URL("./package.json", import.meta.url)) as {
  version?: string;
};
const migrationJournal = readJsonFile(
  new URL("../../packages/core/drizzle/meta/_journal.json", import.meta.url),
) as { entries?: { tag?: string }[] };
const schemaVersion = migrationJournal.entries?.at(-1)?.tag ?? "unknown";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  env: {
    APP_VERSION: webPackage.version ?? "0.0.0",
    SCHEMA_VERSION: schemaVersion,
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "8mb",
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          {
            key: "Content-Security-Policy",
            value: "base-uri 'self'; form-action 'self'; frame-ancestors 'self'; object-src 'none'",
          },
        ],
      },
    ];
  },
  transpilePackages: [
    "@qingjian/config",
    "@qingjian/core",
    "@qingjian/shared",
    "@qingjian/tokens",
    "@qingjian/ui",
  ],
};

export default nextConfig;
