/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: "8mb",
    },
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
