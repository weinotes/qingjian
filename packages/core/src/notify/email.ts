/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import nodemailer from "nodemailer";

export interface EmailConfig {
  host: string;
  port: number;
  secure: boolean;
  user?: string;
  password?: string;
  from: string;
}

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

export function resolveEmailConfig(env: NodeJS.ProcessEnv = process.env): EmailConfig | null {
  const host = env.SMTP_HOST?.trim();
  if (!host) return null;
  const rawPort = Number(env.SMTP_PORT?.trim() || "465");
  const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 465;
  const secureRaw = env.SMTP_SECURE?.trim().toLowerCase();
  const secure = secureRaw ? secureRaw === "true" || secureRaw === "1" : port === 465;
  return {
    host,
    port,
    secure,
    user: env.SMTP_USER?.trim() || undefined,
    password: env.SMTP_PASSWORD || undefined,
    from: env.SMTP_FROM?.trim() || "青简 <noreply@localhost>",
  };
}

export async function sendEmail(
  config: EmailConfig,
  message: EmailMessage,
): Promise<{ messageId: string }> {
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: config.user ? { user: config.user, pass: config.password } : undefined,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 15000,
  });
  const info = await transporter.sendMail({
    from: config.from,
    to: message.to,
    subject: message.subject,
    text: message.text,
  });
  return { messageId: info.messageId };
}

/** Sends an email when SMTP is configured; returns false when skipped. */
export async function sendEmailIfConfigured(message: EmailMessage): Promise<boolean> {
  const config = resolveEmailConfig();
  if (!config) return false;
  await sendEmail(config, message);
  return true;
}
