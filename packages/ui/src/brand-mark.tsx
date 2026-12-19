/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { SVGProps } from "react";

export function BrandMark({
  size = 32,
  ...props
}: { size?: number } & Omit<SVGProps<SVGSVGElement>, "viewBox" | "width" | "height">) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      width={size}
      height={size}
      role="img"
      aria-label="青简 Qingjian"
      {...props}
    >
      <circle cx="64" cy="64" r="60" fill="#9E2A2B" />
      <g fill="none" strokeWidth="9" strokeLinejoin="round">
        <rect
          x="24"
          y="38"
          width="52"
          height="52"
          rx="8"
          transform="rotate(45 50 64)"
          stroke="#F6F1E6"
        />
        <rect
          x="52"
          y="38"
          width="52"
          height="52"
          rx="8"
          transform="rotate(45 78 64)"
          stroke="#F0D6A4"
        />
      </g>
    </svg>
  );
}
