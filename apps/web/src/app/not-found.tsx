/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "页面未找到 · 青简" };

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-paper px-5 py-12 text-center">
      <p className="font-serif-cn text-6xl font-bold text-bamboo">404</p>
      <h1 className="mt-4 font-serif-cn text-2xl font-bold">页面未找到</h1>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink/60">
        您访问的内容可能已被删除、尚未发布，或者链接地址有误。
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
          href="/"
        >
          返回首页
        </Link>
        <Link
          className="inline-flex h-10 items-center rounded-full border border-ink/20 px-5 text-sm font-medium text-ink/80 hover:bg-ink/5"
          href="/search"
        >
          站内搜索
        </Link>
      </div>
    </main>
  );
}
