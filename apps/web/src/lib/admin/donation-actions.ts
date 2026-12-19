/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { donation, eq, parseYuanToFen } from "@qingjian/core";

import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function nullable(value: string | undefined): string | null {
  return value && value.length > 0 ? value : null;
}

const donationSchema = z.object({
  donorName: z.string().trim().min(1, "请填写捐赠人或单位名称").max(120, "捐赠人名称过长"),
  amountYuan: z.string().trim().min(1, "请填写金额"),
  purpose: z.string().trim().max(200, "用途说明过长").optional(),
  method: z.enum(["bank_transfer", "cash", "other"]),
  receivedAt: z
    .string()
    .trim()
    .refine((value) => value === "" || /^\d{4}-\d{2}-\d{2}$/.test(value), "到账日期应为 YYYY-MM-DD"),
  note: z.string().trim().max(500, "备注过长").optional(),
});

export async function createDonationAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("payments.confirm_offline");
  const parsed = donationSchema.safeParse({
    donorName: field(formData, "donorName"),
    amountYuan: field(formData, "amountYuan"),
    purpose: field(formData, "purpose"),
    method: field(formData, "method") || "bank_transfer",
    receivedAt: field(formData, "receivedAt"),
    note: field(formData, "note"),
  });
  if (!parsed.success) redirect("/admin/donations?error=invalid");
  const data = parsed.data;
  const amount = parseYuanToFen(data.amountYuan);
  if (amount === null || amount <= 0) redirect("/admin/donations?error=amount");

  const db = getDb();
  const id = randomUUID();
  try {
    await db.insert(donation).values({
      id,
      donorName: data.donorName,
      amount,
      purpose: nullable(data.purpose),
      method: data.method,
      receivedAt: nullable(data.receivedAt),
      note: nullable(data.note),
      recordedBy: session.user.id,
    });
  } catch {
    redirect("/admin/donations?error=failed");
  }

  await writeAudit({
    actorId: session.user.id,
    action: "donation.create",
    targetType: "donation",
    targetId: id,
    diff: { donorName: data.donorName, amount, method: data.method },
  });

  revalidatePath("/admin/donations");
  redirect("/admin/donations?ok=created");
}

export async function deleteDonationAction(formData: FormData): Promise<void> {
  const session = await requireAdmin("payments.confirm_offline");
  const id = field(formData, "id");
  if (!id) redirect("/admin/donations");
  const db = getDb();
  const rows = await db.select().from(donation).where(eq(donation.id, id));
  const existing = rows[0];
  if (existing) {
    await db.delete(donation).where(eq(donation.id, id));
    await writeAudit({
      actorId: session.user.id,
      action: "donation.delete",
      targetType: "donation",
      targetId: id,
      diff: { donorName: existing.donorName, amount: existing.amount },
    });
  }
  revalidatePath("/admin/donations");
  redirect("/admin/donations?ok=deleted");
}
