/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

export function getUploadDir(): string {
  const configured = process.env.UPLOAD_DIR?.trim() || "./data/uploads";
  return path.resolve(process.cwd(), configured);
}

export function isValidStorageKey(key: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(key) && !key.includes("..");
}

function resolveUploadPath(storageKey: string): string {
  if (!isValidStorageKey(storageKey)) {
    throw new Error("Invalid storage key");
  }
  const dir = getUploadDir();
  const target = path.join(dir, storageKey);
  if (!target.startsWith(dir + path.sep)) {
    throw new Error("Invalid storage key");
  }
  return target;
}

export async function saveUpload(storageKey: string, data: Uint8Array): Promise<void> {
  const dir = getUploadDir();
  await mkdir(dir, { recursive: true });
  await writeFile(resolveUploadPath(storageKey), data);
}

export async function readUpload(storageKey: string): Promise<Buffer | null> {
  try {
    return await readFile(resolveUploadPath(storageKey));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export async function deleteUpload(storageKey: string): Promise<void> {
  try {
    await unlink(resolveUploadPath(storageKey));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}
