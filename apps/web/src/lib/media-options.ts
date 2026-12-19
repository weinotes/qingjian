/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { desc, media } from "@qingjian/core";

import { getDb } from "./db";

export async function getMediaOptions(): Promise<{ id: string; filename: string }[]> {
  return getDb()
    .select({ id: media.id, filename: media.filename })
    .from(media)
    .orderBy(desc(media.createdAt))
    .limit(200);
}
