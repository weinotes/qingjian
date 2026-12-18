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
