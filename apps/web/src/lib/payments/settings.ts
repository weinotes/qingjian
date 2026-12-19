/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { openPaymentConfig, resolveAlipayConfig, resolveWechatPayConfig } from "@qingjian/core";

import {
  ALIPAY_SETTING_KEY,
  readPaymentSettingRow,
  settingsSecret,
  WECHAT_PAY_SETTING_KEY,
} from "@/lib/payments/config";

export interface WechatPayAdminState {
  source: "database" | "environment" | "none";
  enabled: boolean;
  mchid: string;
  appid: string;
  certSerial: string;
  notifyUrl: string;
  hasApiV3Key: boolean;
  hasPrivateKey: boolean;
  hasPlatformCert: boolean;
}

export interface AlipayAdminState {
  source: "database" | "environment" | "none";
  enabled: boolean;
  appId: string;
  gatewayUrl: string;
  hasPrivateKey: boolean;
  hasAlipayPublicKey: boolean;
}

export interface WechatStoredConfig {
  mchid?: string;
  appid?: string;
  apiV3Key?: string;
  certSerial?: string;
  privateKeyPem?: string;
  platformCertPem?: string;
  notifyUrl?: string;
}

export interface AlipayStoredConfig {
  appId?: string;
  privateKeyPem?: string;
  alipayPublicKeyPem?: string;
  gatewayUrl?: string;
}

async function readWechatAdminState(): Promise<WechatPayAdminState> {
  const row = await readPaymentSettingRow(WECHAT_PAY_SETTING_KEY);
  if (row.found) {
    const stored = (row.value ?? {}) as { enabled?: boolean; sealed?: string | null };
    const config = openPaymentConfig<WechatStoredConfig>(stored.sealed, settingsSecret());
    return {
      source: "database",
      enabled: stored.enabled === true,
      mchid: config?.mchid?.trim() ?? "",
      appid: config?.appid?.trim() ?? "",
      certSerial: config?.certSerial?.trim() ?? "",
      notifyUrl: config?.notifyUrl?.trim() ?? "",
      hasApiV3Key: Boolean(config?.apiV3Key?.trim()),
      hasPrivateKey: Boolean(config?.privateKeyPem?.trim()),
      hasPlatformCert: Boolean(config?.platformCertPem?.trim()),
    };
  }
  const envConfig = resolveWechatPayConfig(process.env);
  return {
    source: envConfig ? "environment" : "none",
    enabled: Boolean(envConfig),
    mchid: "",
    appid: "",
    certSerial: "",
    notifyUrl: "",
    hasApiV3Key: Boolean(envConfig),
    hasPrivateKey: Boolean(envConfig),
    hasPlatformCert: Boolean(envConfig),
  };
}

async function readAlipayAdminState(): Promise<AlipayAdminState> {
  const row = await readPaymentSettingRow(ALIPAY_SETTING_KEY);
  if (row.found) {
    const stored = (row.value ?? {}) as { enabled?: boolean; sealed?: string | null };
    const config = openPaymentConfig<AlipayStoredConfig>(stored.sealed, settingsSecret());
    return {
      source: "database",
      enabled: stored.enabled === true,
      appId: config?.appId?.trim() ?? "",
      gatewayUrl: config?.gatewayUrl?.trim() ?? "",
      hasPrivateKey: Boolean(config?.privateKeyPem?.trim()),
      hasAlipayPublicKey: Boolean(config?.alipayPublicKeyPem?.trim()),
    };
  }
  const envConfig = resolveAlipayConfig(process.env);
  return {
    source: envConfig ? "environment" : "none",
    enabled: Boolean(envConfig),
    appId: "",
    gatewayUrl: "",
    hasPrivateKey: Boolean(envConfig),
    hasAlipayPublicKey: Boolean(envConfig),
  };
}

export async function getPaymentSettingsAdminState(): Promise<{
  wechat: WechatPayAdminState;
  alipay: AlipayAdminState;
}> {
  const [wechat, alipay] = await Promise.all([readWechatAdminState(), readAlipayAdminState()]);
  return { wechat, alipay };
}
