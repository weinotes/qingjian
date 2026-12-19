/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

import type { AlipayConfig } from "./alipay";
import type { WechatPayConfig } from "./wechat";

const VERSION = "v1";
const KDF_SALT = "qingjian-payment-settings-v1";
const ALIPAY_DEFAULT_GATEWAY = "https://openapi.alipay.com/gateway.do";

function deriveKey(secret: string): Buffer {
  return scryptSync(secret, KDF_SALT, 32);
}

/** Encrypts a payment settings object with AES-256-GCM keyed by the deployment secret. */
export function sealPaymentConfig(value: unknown, secret: string): string {
  if (!secret) throw new Error("A secret is required to seal payment settings");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(secret), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [
    VERSION,
    iv.toString("base64url"),
    tag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

/** Decrypts a sealed payment settings payload; returns null on tampering or a wrong secret. */
export function openPaymentConfig<T>(sealed: unknown, secret: string): T | null {
  if (typeof sealed !== "string" || !secret) return null;
  const parts = sealed.split(".");
  if (parts.length !== 4 || parts[0] !== VERSION) return null;
  try {
    const iv = Buffer.from(parts[1] ?? "", "base64url");
    const tag = Buffer.from(parts[2] ?? "", "base64url");
    const data = Buffer.from(parts[3] ?? "", "base64url");
    const decipher = createDecipheriv("aes-256-gcm", deriveKey(secret), iv);
    decipher.setAuthTag(tag);
    const text = Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export interface StoredChannelSetting {
  enabled?: boolean;
  sealed?: string | null;
}

function normalizePem(value: string | undefined): string {
  return (value ?? "").replace(/\\n/g, "\n").trim();
}

/** Resolves an enabled WeChat Pay config stored in the settings table, or null if disabled/incomplete. */
export function resolveWechatPayStored(value: unknown, secret: string): WechatPayConfig | null {
  const stored = (value ?? {}) as StoredChannelSetting;
  if (stored.enabled !== true) return null;
  const config = openPaymentConfig<Partial<WechatPayConfig>>(stored.sealed, secret);
  if (!config) return null;
  const mchid = config.mchid?.trim() ?? "";
  const appid = config.appid?.trim() ?? "";
  const apiV3Key = config.apiV3Key?.trim() ?? "";
  const certSerial = config.certSerial?.trim() ?? "";
  const privateKeyPem = normalizePem(config.privateKeyPem);
  const platformCertPem = normalizePem(config.platformCertPem);
  if (!mchid || !appid || !apiV3Key || !certSerial || !privateKeyPem || !platformCertPem) {
    return null;
  }
  const notifyUrl = config.notifyUrl?.trim() || undefined;
  return { mchid, appid, apiV3Key, certSerial, privateKeyPem, platformCertPem, notifyUrl };
}

/** Resolves an enabled Alipay config stored in the settings table, or null if disabled/incomplete. */
export function resolveAlipayStored(value: unknown, secret: string): AlipayConfig | null {
  const stored = (value ?? {}) as StoredChannelSetting;
  if (stored.enabled !== true) return null;
  const config = openPaymentConfig<Partial<AlipayConfig>>(stored.sealed, secret);
  if (!config) return null;
  const appId = config.appId?.trim() ?? "";
  const privateKeyPem = normalizePem(config.privateKeyPem);
  const alipayPublicKeyPem = normalizePem(config.alipayPublicKeyPem);
  if (!appId || !privateKeyPem || !alipayPublicKeyPem) return null;
  return {
    appId,
    privateKeyPem,
    alipayPublicKeyPem,
    gatewayUrl: config.gatewayUrl?.trim() || ALIPAY_DEFAULT_GATEWAY,
  };
}
