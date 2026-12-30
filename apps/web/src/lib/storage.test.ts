/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sent: { name: string; input: unknown }[] = [];
let getBehavior: (() => Promise<unknown>) | null = null;

vi.mock("@aws-sdk/client-s3", () => {
  class FakeCommand {
    constructor(
      public readonly name: string,
      public readonly input: unknown,
    ) {}
  }
  return {
    S3Client: class {
      async send(command: FakeCommand) {
        sent.push({ name: command.name, input: command.input });
        if (command.name === "GetObjectCommand" && getBehavior) return getBehavior();
        return {};
      }
    },
    PutObjectCommand: class extends FakeCommand {
      constructor(input: unknown) {
        super("PutObjectCommand", input);
      }
    },
    GetObjectCommand: class extends FakeCommand {
      constructor(input: unknown) {
        super("GetObjectCommand", input);
      }
    },
    DeleteObjectCommand: class extends FakeCommand {
      constructor(input: unknown) {
        super("DeleteObjectCommand", input);
      }
    },
  };
});

import { deleteUpload, readUpload, saveUpload } from "./storage";

describe("S3 storage driver", () => {
  const original = { ...process.env };

  beforeEach(() => {
    sent.length = 0;
    getBehavior = null;
    process.env.STORAGE_DRIVER = "s3";
    process.env.S3_BUCKET = "qingjian-bucket";
    process.env.S3_REGION = "cn-north-1";
    process.env.S3_ACCESS_KEY_ID = "access-key";
    process.env.S3_SECRET_ACCESS_KEY = "secret-key";
    process.env.S3_KEY_PREFIX = "/uploads/";
  });

  afterEach(() => {
    process.env = { ...original };
  });

  it("puts, gets and deletes objects under the configured prefix", async () => {
    await saveUpload("abc.png", new Uint8Array([1, 2, 3]));
    expect(sent[0]).toEqual({
      name: "PutObjectCommand",
      input: { Bucket: "qingjian-bucket", Key: "uploads/abc.png", Body: new Uint8Array([1, 2, 3]) },
    });

    getBehavior = async () => ({
      Body: { transformToByteArray: async () => new Uint8Array([4, 5]) },
    });
    const data = await readUpload("abc.png");
    expect(data?.equals(Buffer.from([4, 5]))).toBe(true);
    expect(sent[1]).toEqual({
      name: "GetObjectCommand",
      input: { Bucket: "qingjian-bucket", Key: "uploads/abc.png" },
    });

    await deleteUpload("abc.png");
    expect(sent[2]).toEqual({
      name: "DeleteObjectCommand",
      input: { Bucket: "qingjian-bucket", Key: "uploads/abc.png" },
    });
  });

  it("returns null when the object does not exist", async () => {
    getBehavior = async () => {
      const error = new Error("missing");
      error.name = "NoSuchKey";
      throw error;
    };
    await expect(readUpload("missing.png")).resolves.toBeNull();
  });

  it("fails clearly when required credentials are missing", async () => {
    delete process.env.S3_BUCKET;
    await expect(saveUpload("abc.png", new Uint8Array([1]))).rejects.toThrow(
      /S3_BUCKET/,
    );
  });

  it("rejects traversal keys before touching S3", async () => {
    await expect(saveUpload("../secret", new Uint8Array([1]))).rejects.toThrow(
      /Invalid storage key/,
    );
  });
});
