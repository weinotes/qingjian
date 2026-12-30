/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface PortalNavItem {
  href: string;
  label: string;
}

export function PortalNav({
  items,
  variant = "solid",
}: {
  items: PortalNavItem[];
  variant?: "solid" | "light";
}) {
  const pathname = usePathname();
  const light = variant === "light";
  return (
    <nav
      className={
        light
          ? "flex min-w-0 max-w-full flex-1 items-center gap-0.5 overflow-x-auto whitespace-nowrap text-sm font-medium sm:text-[15px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          : "flex flex-wrap items-center gap-x-0.5 text-sm font-medium sm:text-[15px]"
      }
    >
      {items.map((item) => {
        const active =
          item.href === "/"
            ? pathname === "/"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={
              light
                ? `relative shrink-0 px-3 py-3 tracking-wide transition-colors sm:px-4 ${
                    active
                      ? "font-semibold text-bamboo after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:bg-bamboo sm:after:inset-x-4"
                      : "text-ink/75 hover:text-bamboo"
                  }`
                : `relative px-3 py-3 tracking-wide transition-colors sm:px-4 ${
                    active
                      ? "bg-ink/25 text-white after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:bg-paper/90"
                      : "text-paper/85 hover:bg-white/10 hover:text-white"
                  }`
            }
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
