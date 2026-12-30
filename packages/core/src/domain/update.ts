/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

export const UPDATE_POLICIES = ["off", "manual", "patch"] as const;
export type UpdatePolicy = (typeof UPDATE_POLICIES)[number];

export function isUpdatePolicy(value: string | undefined | null): value is UpdatePolicy {
  return (UPDATE_POLICIES as readonly string[]).includes(value ?? "");
}

function parseVersion(value: string): [number, number, number] {
  const parts = value
    .trim()
    .replace(/^v/i, "")
    .split("-")[0]
    ?.split(".")
    .map((part) => {
      const num = Number.parseInt(part, 10);
      return Number.isFinite(num) ? num : 0;
    });
  return [parts?.[0] ?? 0, parts?.[1] ?? 0, parts?.[2] ?? 0];
}

/** Compares dotted semantic versions (optional leading v and pre-release suffix). */
export function isNewerVersion(candidate: string, current: string): boolean {
  const left = parseVersion(candidate);
  const right = parseVersion(current);
  for (let index = 0; index < 3; index += 1) {
    if (left[index] !== right[index]) return (left[index] ?? 0) > (right[index] ?? 0);
  }
  return false;
}

/** True when `candidate` is a newer patch release on the same major.minor line. */
export function isPatchUpgrade(candidate: string, current: string): boolean {
  const left = parseVersion(candidate);
  const right = parseVersion(current);
  return (
    left[0] === right[0] &&
    left[1] === right[1] &&
    left[2] > right[2]
  );
}
