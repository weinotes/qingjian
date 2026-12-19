/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";

import { PaymentSettingsForm } from "@/components/admin/payment-settings-form";
import { publicBaseUrl } from "@/lib/payments/channels";
import { getPaymentSettingsAdminState } from "@/lib/payments/settings";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "支付设置 · 青简管理后台" };

export default async function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ cleared?: string }>;
}) {
  await requireAdmin("settings.manage");
  const { cleared } = await searchParams;
  const [state, base] = await Promise.all([getPaymentSettingsAdminState(), Promise.resolve(publicBaseUrl())]);

  return (
    <div>
      <h1 className="font-serif-cn text-2xl font-bold">支付设置</h1>
      <p className="mt-1 text-sm text-ink/60">
        配置微信支付（V3 Native）与支付宝（电脑网站支付）。在此保存后优先于环境变量生效；清除后台配置即回退环境变量。
      </p>
      {cleared === "wechat" || cleared === "alipay" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo" role="status">
          已清除后台{cleared === "wechat" ? "微信支付" : "支付宝"}配置，如部署环境设置了对应环境变量将继续生效。
        </p>
      ) : null}
      <p className="mt-4 rounded-xl border border-ink/10 bg-white/50 px-4 py-3 text-xs leading-relaxed text-ink/55">
        敏感凭据（私钥、APIv3 密钥、平台证书）使用 <code className="rounded bg-ink/5 px-1">BETTER_AUTH_SECRET</code>{" "}
        派生的密钥加密后存入数据库，不会回显到页面或写入审计日志。更改{" "}
        <code className="rounded bg-ink/5 px-1">BETTER_AUTH_SECRET</code>{" "}
        会导致已有配置无法解密，需要在此重新填写。修改配置后请确认 Web 与 Worker 服务可读取同一数据库。
      </p>
      <div className="mt-6">
        <PaymentSettingsForm wechat={state.wechat} alipay={state.alipay} callbackBase={base} />
      </div>
    </div>
  );
}
