/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import { useEffect, useState } from "react";

export function WechatBrowserNotice() {
  const [visible, setVisible] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (/MicroMessenger/i.test(navigator.userAgent)) {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable inside some WebViews; the banner text still explains how to open externally.
    }
  }

  return (
    <div
      role="status"
      className="border-b border-cinnabar/20 bg-cinnabar/10 px-4 py-2 text-xs leading-relaxed text-cinnabar sm:px-6"
    >
      当前为微信内置浏览器，文件下载可能受限。请点击右上角「…」选择「在浏览器中打开」，或
      <button type="button" className="mx-1 font-medium underline" onClick={() => void copyLink()}>
        {copied ? "已复制本页链接" : "复制本页链接"}
      </button>
      到浏览器访问。
    </div>
  );
}
