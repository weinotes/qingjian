/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";

import { OauthProviderForm } from "@/components/admin/oauth-settings-form";
import { getOauthAdminStates } from "@/lib/oauth/config";
import { publicBaseUrl } from "@/lib/payments/channels";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "第三方登录 · 青简管理后台" };

const HINTS: Record<string, string> = {
  wechat:
    "微信开放平台「网站应用」扫码登录（snsapi_login）。需要已认证的组织主体与网站应用，授权回调地址须与下方完全一致。",
  qq: "QQ 互联「网站应用」登录（get_user_info）。需在 QQ 互联后台登记网站域名与回调地址。",
};

export default async function AdminOauthPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string }>;
}) {
  await requireAdmin("settings.manage");
  const { ok } = await searchParams;
  const states = await getOauthAdminStates();
  const base = publicBaseUrl();

  return (
    <div className="max-w-3xl">
      <div>
        <h1 className="font-serif-cn text-2xl font-bold">第三方登录</h1>
        <p className="mt-1 text-sm text-ink/60">
          配置微信 / QQ 登录凭据后，登录页会展示对应入口；未启用或未配置完整时登录页不展示任何第三方入口。凭据经
          BETTER_AUTH_SECRET 派生密钥加密后存入数据库，页面与审计日志均不回显明文。
        </p>
      </div>

      {ok === "cleared" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo" role="status">
          渠道配置已清除。
        </p>
      ) : null}

      <div className="mt-6 space-y-6">
        {states.map((provider) => (
          <OauthProviderForm
            key={provider.id}
            provider={{
              id: provider.id,
              label: provider.label,
              enabled: provider.enabled,
              appId: provider.appId,
              hasAppSecret: provider.hasAppSecret,
            }}
            callbackUrl={`${base}/api/auth/callback/${provider.id}`}
            hint={HINTS[provider.id] ?? ""}
          />
        ))}
      </div>

      <p className="mt-6 text-xs leading-relaxed text-ink/50">
        首次使用第三方登录会自动创建本地账号（昵称与头像取自开放平台，邮箱为平台占位地址）；如需成为会员，登录后仍按正常流程提交入会申请。
      </p>
    </div>
  );
}
