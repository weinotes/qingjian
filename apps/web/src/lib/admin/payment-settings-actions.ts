/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { createPrivateKey, createPublicKey, X509Certificate } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  eq,
  openPaymentConfig,
  sealPaymentConfig,
  setting,
  type StoredChannelSetting,
} from "@qingjian/core";

import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import {
  ALIPAY_SETTING_KEY,
  readPaymentSettingRow,
  settingsSecret,
  WECHAT_PAY_SETTING_KEY,
} from "@/lib/payments/config";
import {
  type AlipayStoredConfig,
  type WechatStoredConfig,
} from "@/lib/payments/settings";
import { requireAdmin } from "@/lib/session";

export interface PaymentSettingsFormState {
  error: string | null;
  saved: boolean;
}

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function normalizePem(value: string): string {
  return value.replace(/\\n/g, "\n").trim();
}

function isValidPrivateKey(pem: string): boolean {
  try {
    createPrivateKey(pem);
    return true;
  } catch {
    return false;
  }
}

function isValidPublicKeyOrCert(pem: string): boolean {
  try {
    new X509Certificate(pem);
    return true;
  } catch {
    // fall through to public key parsing
  }
  try {
    createPublicKey(pem);
    return true;
  } catch {
    return false;
  }
}

async function upsertSetting(key: string, value: unknown, operatorId: string): Promise<void> {
  const now = new Date();
  await getDb()
    .insert(setting)
    .values({ key, value, updatedBy: operatorId, updatedAt: now })
    .onConflictDoUpdate({
      target: setting.key,
      set: { value, updatedBy: operatorId, updatedAt: now },
    });
}

async function deleteSetting(key: string): Promise<void> {
  await getDb().delete(setting).where(eq(setting.key, key));
}

async function readExisting<T>(key: string, secret: string): Promise<T | null> {
  const row = await readPaymentSettingRow(key);
  if (!row.found) return null;
  const stored = (row.value ?? {}) as StoredChannelSetting;
  return openPaymentConfig<T>(stored.sealed, secret);
}

export async function saveWechatPaySettingsAction(
  _previous: PaymentSettingsFormState,
  formData: FormData,
): Promise<PaymentSettingsFormState> {
  const session = await requireAdmin("settings.manage");
  const secret = settingsSecret();
  if (!secret) {
    return { error: "服务端未配置 BETTER_AUTH_SECRET，无法保存支付配置。", saved: false };
  }

  const existing = await readExisting<WechatStoredConfig>(WECHAT_PAY_SETTING_KEY, secret);
  const enabled = formData.get("enabled") === "on";
  const mchid = field(formData, "mchid").trim();
  const appid = field(formData, "appid").trim();
  const certSerial = field(formData, "certSerial").trim();
  const notifyUrl = field(formData, "notifyUrl").trim();
  const apiV3Key = field(formData, "apiV3Key").trim() || existing?.apiV3Key?.trim() || "";
  const privateKeyPem =
    normalizePem(field(formData, "privateKeyPem")) || normalizePem(existing?.privateKeyPem ?? "");
  const platformCertPem =
    normalizePem(field(formData, "platformCertPem")) ||
    normalizePem(existing?.platformCertPem ?? "");

  if (notifyUrl && !/^https?:\/\//i.test(notifyUrl)) {
    return { error: "回调地址需以 http:// 或 https:// 开头。", saved: false };
  }
  if (enabled) {
    const missing: string[] = [];
    if (!mchid) missing.push("商户号");
    if (!appid) missing.push("AppID");
    if (!certSerial) missing.push("商户证书序列号");
    if (!apiV3Key) missing.push("APIv3 密钥");
    if (!privateKeyPem) missing.push("商户 API 私钥");
    if (!platformCertPem) missing.push("微信支付平台证书");
    if (missing.length > 0) {
      return { error: `启用微信支付前请填写：${missing.join("、")}。`, saved: false };
    }
    if (apiV3Key.length !== 32) {
      return { error: "APIv3 密钥必须为 32 个字符。", saved: false };
    }
    if (!isValidPrivateKey(privateKeyPem)) {
      return { error: "商户 API 私钥不是有效的 PEM 私钥。", saved: false };
    }
    if (!isValidPublicKeyOrCert(platformCertPem)) {
      return { error: "微信支付平台证书不是有效的 PEM 证书或公钥。", saved: false };
    }
  }

  const hasAny = Boolean(
    mchid || appid || certSerial || apiV3Key || privateKeyPem || platformCertPem || notifyUrl,
  );
  const config: WechatStoredConfig | null = hasAny
    ? {
        mchid,
        appid,
        certSerial,
        apiV3Key,
        privateKeyPem,
        platformCertPem,
        ...(notifyUrl ? { notifyUrl } : {}),
      }
    : null;
  const sealed = config ? sealPaymentConfig(config, secret) : null;

  await upsertSetting(WECHAT_PAY_SETTING_KEY, { enabled, sealed }, session.user.id);
  await writeAudit({
    actorId: session.user.id,
    action: "payment.settings_update",
    targetType: "setting",
    targetId: WECHAT_PAY_SETTING_KEY,
    diff: { channel: "wechat", enabled, configured: Boolean(sealed), mchid: mchid || null, appid: appid || null },
  });
  revalidatePath("/admin/payments");
  return { error: null, saved: true };
}

export async function saveAlipaySettingsAction(
  _previous: PaymentSettingsFormState,
  formData: FormData,
): Promise<PaymentSettingsFormState> {
  const session = await requireAdmin("settings.manage");
  const secret = settingsSecret();
  if (!secret) {
    return { error: "服务端未配置 BETTER_AUTH_SECRET，无法保存支付配置。", saved: false };
  }

  const existing = await readExisting<AlipayStoredConfig>(ALIPAY_SETTING_KEY, secret);
  const enabled = formData.get("enabled") === "on";
  const appId = field(formData, "appId").trim();
  const gatewayUrl = field(formData, "gatewayUrl").trim();
  const privateKeyPem =
    normalizePem(field(formData, "privateKeyPem")) || normalizePem(existing?.privateKeyPem ?? "");
  const alipayPublicKeyPem =
    normalizePem(field(formData, "alipayPublicKeyPem")) ||
    normalizePem(existing?.alipayPublicKeyPem ?? "");

  if (gatewayUrl && !/^https?:\/\//i.test(gatewayUrl)) {
    return { error: "网关地址需以 http:// 或 https:// 开头。", saved: false };
  }
  if (enabled) {
    const missing: string[] = [];
    if (!appId) missing.push("AppID");
    if (!privateKeyPem) missing.push("应用私钥");
    if (!alipayPublicKeyPem) missing.push("支付宝公钥");
    if (missing.length > 0) {
      return { error: `启用支付宝前请填写：${missing.join("、")}。`, saved: false };
    }
    if (!isValidPrivateKey(privateKeyPem)) {
      return { error: "应用私钥不是有效的 PEM 私钥。", saved: false };
    }
    if (!isValidPublicKeyOrCert(alipayPublicKeyPem)) {
      return { error: "支付宝公钥不是有效的 PEM 公钥或证书。", saved: false };
    }
  }

  const hasAny = Boolean(appId || gatewayUrl || privateKeyPem || alipayPublicKeyPem);
  const config: AlipayStoredConfig | null = hasAny
    ? {
        appId,
        privateKeyPem,
        alipayPublicKeyPem,
        ...(gatewayUrl ? { gatewayUrl } : {}),
      }
    : null;
  const sealed = config ? sealPaymentConfig(config, secret) : null;

  await upsertSetting(ALIPAY_SETTING_KEY, { enabled, sealed }, session.user.id);
  await writeAudit({
    actorId: session.user.id,
    action: "payment.settings_update",
    targetType: "setting",
    targetId: ALIPAY_SETTING_KEY,
    diff: { channel: "alipay", enabled, configured: Boolean(sealed), appId: appId || null },
  });
  revalidatePath("/admin/payments");
  return { error: null, saved: true };
}

export async function clearWechatPaySettingsAction(): Promise<void> {
  const session = await requireAdmin("settings.manage");
  await deleteSetting(WECHAT_PAY_SETTING_KEY);
  await writeAudit({
    actorId: session.user.id,
    action: "payment.settings_clear",
    targetType: "setting",
    targetId: WECHAT_PAY_SETTING_KEY,
    diff: { channel: "wechat" },
  });
  revalidatePath("/admin/payments");
  redirect("/admin/payments?cleared=wechat");
}

export async function clearAlipaySettingsAction(): Promise<void> {
  const session = await requireAdmin("settings.manage");
  await deleteSetting(ALIPAY_SETTING_KEY);
  await writeAudit({
    actorId: session.user.id,
    action: "payment.settings_clear",
    targetType: "setting",
    targetId: ALIPAY_SETTING_KEY,
    diff: { channel: "alipay" },
  });
  revalidatePath("/admin/payments");
  redirect("/admin/payments?cleared=alipay");
}
