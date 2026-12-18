import Link from "next/link";

import { getOrgPreset } from "@qingjian/core";
import { BrandMark } from "@qingjian/ui";

import { getDirectorySettings, getSiteConfig } from "@/lib/site";

export async function PortalHeader() {
  const site = await getSiteConfig();
  const preset = getOrgPreset(site.type);
  return (
    <header className="border-b border-ink/10 bg-paper/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <BrandMark size={36} />
          <span className="leading-tight">
            <span className="block font-serif-cn text-lg font-bold tracking-wide">{site.name}</span>
            {site.englishName ? (
              <span className="block text-[10px] font-medium tracking-[0.14em] text-bamboo">
                {site.englishName}
              </span>
            ) : null}
          </span>
        </Link>
        <nav className="flex items-center gap-4 text-sm text-ink/70 sm:gap-5">
          <Link className="transition-colors hover:text-ink" href="/">
            首页
          </Link>
          <Link className="transition-colors hover:text-ink" href="/posts">
            文章公告
          </Link>
          <Link className="transition-colors hover:text-ink" href="/papers">
            征文投稿
          </Link>
          <Link className="transition-colors hover:text-ink" href="/elections">
            换届选举
          </Link>
          <Link className="transition-colors hover:text-ink" href="/activities">
            {preset.terms.activityTitle}
          </Link>
          <Link className="transition-colors hover:text-ink" href="/member">
            会员中心
          </Link>
          <Link
            className="rounded-full border border-ink/20 px-3 py-1 text-xs font-medium text-ink transition-colors hover:bg-ink/5"
            href="/login"
          >
            登录
          </Link>
        </nav>
      </div>
    </header>
  );
}

export async function PortalFooter() {
  const [site, directory] = await Promise.all([getSiteConfig(), getDirectorySettings()]);
  return (
    <footer className="border-t border-ink/10 bg-white/40">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-2 px-5 py-6 text-xs text-ink/55 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <span>
          © {new Date().getFullYear()} {site.name} 版权所有
          {site.icp ? ` · ${site.icp}` : ""}
        </span>
        <span>
          {directory.enabled ? (
            <>
              <Link className="hover:text-ink" href="/members">
                会员名录
              </Link>{" "}
              ·{" "}
            </>
          ) : null}
          技术支持：青简 Qingjian 开源 CMS ·{" "}
          <Link className="hover:text-ink" href="/login">
            管理后台
          </Link>{" "}
          ·{" "}
          <a className="hover:text-ink" href="/feed.xml">
            RSS
          </a>
        </span>
      </div>
    </footer>
  );
}

export function formatDate(value: Date | null | undefined): string {
  if (!value) return "";
  return value.toLocaleDateString("zh-CN", { year: "numeric", month: "long", day: "numeric" });
}
