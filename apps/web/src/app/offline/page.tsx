/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "网络不可用 · 青简" };

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-paper px-5">
      <div className="w-full max-w-md rounded-2xl border border-ink/10 bg-white/70 p-8 text-center">
        <p className="font-serif-cn text-xl font-bold">当前网络不可用</p>
        <p className="mt-2 text-sm leading-relaxed text-ink/65">
          页面暂时无法加载。请检查网络连接后重试；为避免账号信息残留，离线壳不会缓存任何已访问过的页面内容。
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
        >
          返回首页
        </Link>
      </div>
    </main>
  );
}
