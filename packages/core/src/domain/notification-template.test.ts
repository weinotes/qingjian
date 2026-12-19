/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import { applyNotificationTemplate } from "./notification-template";

describe("notification templates", () => {
  it("keeps the built-in wording when no template is configured", () => {
    expect(applyNotificationTemplate(undefined, { title: "标题", body: "正文" })).toEqual({
      title: "标题",
      body: "正文",
    });
    expect(applyNotificationTemplate({ titleTemplate: "  ", bodyTemplate: "" }, { title: "标题" })).toEqual({
      title: "标题",
      body: "",
    });
  });

  it("substitutes {title} and {body}", () => {
    expect(
      applyNotificationTemplate(
        {
          titleTemplate: "【四川省毛泽东诗词研究会】{title}",
          bodyTemplate: "{body}\n\n——秘书处",
        },
        { title: "入会申请已通过", body: "恭喜！" },
      ),
    ).toEqual({
      title: "【四川省毛泽东诗词研究会】入会申请已通过",
      body: "恭喜！\n\n——秘书处",
    });
  });

  it("clamps oversize output", () => {
    const long = "x".repeat(3000);
    const result = applyNotificationTemplate({ titleTemplate: long, bodyTemplate: long }, { title: "t" });
    expect(result.title.length).toBe(200);
    expect(result.body.length).toBe(2000);
  });
});
