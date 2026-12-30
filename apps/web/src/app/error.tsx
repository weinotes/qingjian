/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Route error boundary caught an error", error);
  }, [error]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-paper px-5 py-12 text-center">
      <p className="font-serif-cn text-5xl font-bold text-cinnabar">出错了</p>
      <h1 className="mt-4 font-serif-cn text-2xl font-bold">页面暂时无法显示</h1>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink/60">
        系统遇到一个意外问题，请稍后重试。如果问题持续出现，请联系站点管理员。
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
        >
          重试
        </button>
        <Link
          className="inline-flex h-10 items-center rounded-full border border-ink/20 px-5 text-sm font-medium text-ink/80 hover:bg-ink/5"
          href="/"
        >
          返回首页
        </Link>
      </div>
    </main>
  );
}
