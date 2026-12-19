/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { NextResponse } from "next/server";

import { createDb } from "@qingjian/core";

export const dynamic = "force-dynamic";

export async function GET() {
  const checks: Record<string, string> = { app: "ok" };
  let healthy = true;

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    checks.database = "not_configured";
    healthy = false;
  } else {
    const { client, close } = createDb(databaseUrl, { max: 1 });
    try {
      await client`select 1`;
      checks.database = "ok";
    } catch {
      checks.database = "unreachable";
      healthy = false;
    } finally {
      await close();
    }
  }

  return NextResponse.json(
    { status: healthy ? "ok" : "degraded", checks },
    { status: healthy ? 200 : 503 },
  );
}
