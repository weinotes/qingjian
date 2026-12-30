/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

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

interface S3Config {
  bucket: string;
  region: string;
  endpoint?: string;
  forcePathStyle: boolean;
  accessKeyId: string;
  secretAccessKey: string;
  keyPrefix: string;
}

function storageDriver(): "local" | "s3" {
  const raw = (process.env.STORAGE_DRIVER ?? "local").trim().toLowerCase();
  return raw === "s3" ? "s3" : "local";
}

function normalizePrefix(value: string | undefined): string {
  const trimmed = (value ?? "").trim().replace(/^\/+/, "");
  if (!trimmed) return "";
  return trimmed.endsWith("/") ? trimmed : `${trimmed}/`;
}

function getS3Config(): S3Config {
  const bucket = process.env.S3_BUCKET?.trim() ?? "";
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim() ?? "";
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim() ?? "";
  if (!bucket || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "S3 storage requires S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY",
    );
  }
  return {
    bucket,
    region: process.env.S3_REGION?.trim() || "us-east-1",
    endpoint: process.env.S3_ENDPOINT?.trim() || undefined,
    forcePathStyle: (process.env.S3_FORCE_PATH_STYLE ?? "true").trim().toLowerCase() !== "false",
    accessKeyId,
    secretAccessKey,
    keyPrefix: normalizePrefix(process.env.S3_KEY_PREFIX),
  };
}

let cachedClient: { fingerprint: string; client: S3Client } | null = null;

function getS3Client(config: S3Config): S3Client {
  const fingerprint = JSON.stringify([
    config.region,
    config.endpoint ?? "",
    config.forcePathStyle,
    config.accessKeyId,
    config.secretAccessKey,
  ]);
  if (cachedClient?.fingerprint === fingerprint) return cachedClient.client;
  const client = new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: config.forcePathStyle,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
  cachedClient = { fingerprint, client };
  return client;
}

function objectKey(config: S3Config, storageKey: string): string {
  return `${config.keyPrefix}${storageKey}`;
}

function isMissingObjectError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { name?: string; $metadata?: { httpStatusCode?: number } };
  return (
    candidate.name === "NoSuchKey" ||
    candidate.name === "NotFound" ||
    candidate.$metadata?.httpStatusCode === 404
  );
}

export async function saveUpload(storageKey: string, data: Uint8Array): Promise<void> {
  if (storageDriver() === "s3") {
    if (!isValidStorageKey(storageKey)) throw new Error("Invalid storage key");
    const config = getS3Config();
    await getS3Client(config).send(
      new PutObjectCommand({
        Bucket: config.bucket,
        Key: objectKey(config, storageKey),
        Body: data,
      }),
    );
    return;
  }
  const dir = getUploadDir();
  await mkdir(dir, { recursive: true });
  await writeFile(resolveUploadPath(storageKey), data);
}

export async function readUpload(storageKey: string): Promise<Buffer | null> {
  if (storageDriver() === "s3") {
    if (!isValidStorageKey(storageKey)) return null;
    const config = getS3Config();
    try {
      const response = await getS3Client(config).send(
        new GetObjectCommand({
          Bucket: config.bucket,
          Key: objectKey(config, storageKey),
        }),
      );
      const body = response.Body as { transformToByteArray?: () => Promise<Uint8Array> } | undefined;
      if (!body?.transformToByteArray) return null;
      return Buffer.from(await body.transformToByteArray());
    } catch (error) {
      if (isMissingObjectError(error)) return null;
      throw error;
    }
  }
  try {
    return await readFile(resolveUploadPath(storageKey));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export async function deleteUpload(storageKey: string): Promise<void> {
  if (storageDriver() === "s3") {
    if (!isValidStorageKey(storageKey)) throw new Error("Invalid storage key");
    const config = getS3Config();
    await getS3Client(config).send(
      new DeleteObjectCommand({
        Bucket: config.bucket,
        Key: objectKey(config, storageKey),
      }),
    );
    return;
  }
  try {
    await unlink(resolveUploadPath(storageKey));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}
