/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const SW_SOURCE = readFileSync(
  fileURLToPath(new URL("../../public/sw.js", import.meta.url)),
  "utf8",
);

type Handler = (event: unknown) => void;

interface FetchEventLike {
  request: { method: string; mode: string; url: string };
  respondWith: (value: Promise<Response> | Response) => void;
}

function createWorkerEnvironment(onFetch: (request: unknown) => Promise<Response>) {
  const listeners = new Map<string, Handler>();
  const stores = new Map<string, Map<string, Response>>();
  const absolute = (input: string | { url: string }) => {
    const raw = typeof input === "string" ? input : input.url;
    return new URL(raw, "http://localhost:3000").pathname;
  };
  const caches = {
    open: async (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name) as Map<string, Response>;
      return {
        addAll: async (urls: string[]) => {
          for (const url of urls) store.set(absolute(url), new Response(`cached:${url}`));
        },
        keys: async () => [...store.keys()].map((path) => ({ url: `http://localhost:3000${path}` })),
      };
    },
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: async (input: string) => {
      for (const store of stores.values()) {
        const hit = store.get(absolute(input));
        if (hit) return hit.clone();
      }
      return undefined;
    },
  };
  const self = {
    addEventListener: (type: string, handler: Handler) => listeners.set(type, handler),
    skipWaiting: async () => undefined,
    clients: { claim: async () => undefined },
    location: { origin: "http://localhost:3000" },
  };
  const run = new Function("self", "caches", "fetch", "Response", "URL", SW_SOURCE);
  run(self, caches, onFetch, Response, URL);

  async function dispatchLifecycle(type: string) {
    const pending: Promise<unknown>[] = [];
    listeners.get(type)?.({ waitUntil: (promise: Promise<unknown>) => pending.push(promise) });
    await Promise.all(pending);
  }

  async function dispatchFetch(request: FetchEventLike["request"]): Promise<Response | undefined> {
    let responded: Promise<Response> | Response | undefined;
    listeners.get("fetch")?.({
      request,
      respondWith: (value: Promise<Response> | Response) => {
        responded = value;
      },
    });
    return responded === undefined ? undefined : Promise.resolve(responded);
  }

  return { stores, dispatchLifecycle, dispatchFetch };
}

describe("PWA offline service worker", () => {
  it("precaches the offline page and static icons on install", async () => {
    const env = createWorkerEnvironment(async () => new Response("online"));
    await env.dispatchLifecycle("install");
    const cachedPaths = [...(env.stores.get("qingjian-shell-v1")?.keys() ?? [])];
    expect(cachedPaths).toEqual(["/offline", "/favicon.svg", "/icons/icon-192.png", "/icons/icon-512.png"]);
  });

  it("serves the offline page when a navigation request fails", async () => {
    const env = createWorkerEnvironment(async () => {
      throw new Error("offline");
    });
    await env.dispatchLifecycle("install");
    await env.dispatchLifecycle("activate");
    const response = await env.dispatchFetch({
      method: "GET",
      mode: "navigate",
      url: "http://localhost:3000/posts",
    });
    expect(response).toBeDefined();
    expect(await response?.text()).toBe("cached:/offline");
  });

  it("passes through online navigations and ignores non-GET requests", async () => {
    const env = createWorkerEnvironment(async () => new Response("live page"));
    await env.dispatchLifecycle("install");
    const online = await env.dispatchFetch({
      method: "GET",
      mode: "navigate",
      url: "http://localhost:3000/posts",
    });
    expect(await online?.text()).toBe("live page");

    const posted = await env.dispatchFetch({
      method: "POST",
      mode: "cors",
      url: "http://localhost:3000/api/auth/sign-in/email",
    });
    expect(posted).toBeUndefined();
  });
});
