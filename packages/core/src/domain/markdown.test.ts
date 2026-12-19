/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";

import { renderMarkdown } from "./markdown";

describe("renderMarkdown", () => {
  it("renders headings, paragraphs and inline formatting", () => {
    expect(renderMarkdown("## 标题\n\n第一段\n第二行 **加粗** 与 *斜体*")).toBe(
      "<h2>标题</h2>\n<p>第一段<br />第二行 <strong>加粗</strong> 与 <em>斜体</em></p>",
    );
  });

  it("renders lists, blockquotes and rules", () => {
    const html = renderMarkdown("- 一\n- 二\n\n1. 甲\n2. 乙\n\n> 引用\n\n---");
    expect(html).toContain("<ul><li>一</li><li>二</li></ul>");
    expect(html).toContain("<ol><li>甲</li><li>乙</li></ol>");
    expect(html).toContain("<blockquote><p>引用</p></blockquote>");
    expect(html).toContain("<hr />");
  });

  it("escapes raw HTML and script payloads", () => {
    const html = renderMarkdown('<script>alert("x")</script>\n\nhello <b>world</b>');
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
    expect(html).toContain("hello &lt;b&gt;world&lt;/b&gt;");
  });

  it("allows safe links and strips javascript URLs", () => {
    const html = renderMarkdown("[官网](https://example.org/a?b=1) [站内](/posts/x) [坏链接](javascript:alert(1))");
    expect(html).toContain(
      '<a href="https://example.org/a?b=1" target="_blank" rel="noopener noreferrer">官网</a>',
    );
    expect(html).toContain('<a href="/posts/x" target="_blank" rel="noopener noreferrer">站内</a>');
    expect(html).not.toContain("javascript:");
    expect(html).toContain("坏链接");
  });

  it("renders fenced code blocks and inline code without formatting inside", () => {
    const html = renderMarkdown("```\nconst a = 1 < 2;\n**not bold**\n```\n\n使用 `**原样**` 代码");
    expect(html).toContain("<pre><code>const a = 1 &lt; 2;\n**not bold**</code></pre>");
    expect(html).toContain("<p>使用 <code>**原样**</code> 代码</p>");
  });
});
