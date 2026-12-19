/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import {
  DEFAULT_MEMBERSHIP_APPLICATION_FIELDS,
  getMembershipFormFields,
  validateMembershipFormFields,
} from "./member-form";

describe("membership application form schema", () => {
  it("falls back to the archive columns for legacy member types", () => {
    expect(getMembershipFormFields({})).toEqual([...DEFAULT_MEMBERSHIP_APPLICATION_FIELDS]);
    expect(getMembershipFormFields(null).map((field) => field.key)).toContain("name");
  });

  it("keeps the name field mandatory and accepts custom fields", () => {
    const result = validateMembershipFormFields({
      fields: [
        { key: "name", label: "姓名", type: "text", required: false },
        { key: "referee", label: "推荐人", type: "text", required: true },
      ],
    });
    expect(result.fields).toEqual([
      { key: "name", label: "姓名", type: "text", required: true },
      { key: "referee", label: "推荐人", type: "text", required: true },
    ]);
  });

  it("rejects a schema without a name field", () => {
    expect(
      validateMembershipFormFields({
        fields: [{ key: "organization", label: "单位", type: "text", required: true }],
      }).error,
    ).toContain("name");
  });
});
