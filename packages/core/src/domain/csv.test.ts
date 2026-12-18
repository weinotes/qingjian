import { describe, expect, it } from "vitest";

import { parseCsv } from "./csv";

describe("parseCsv", () => {
  it("parses simple rows with LF and trailing newline", () => {
    expect(parseCsv("a,b\n1,2\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("strips UTF-8 BOM and handles CRLF", () => {
    expect(parseCsv("\uFEFF会员编号,姓名\r\nQJ-2026-0001,张三\r\n")).toEqual([
      ["会员编号", "姓名"],
      ["QJ-2026-0001", "张三"],
    ]);
  });

  it("supports quoted fields with commas, newlines and escaped quotes", () => {
    expect(parseCsv('name,note\n"Smith, John","line1\nline2 ""quoted"""\n')).toEqual([
      ["name", "note"],
      ["Smith, John", 'line1\nline2 "quoted"'],
    ]);
  });

  it("skips fully blank rows and keeps empty trailing fields", () => {
    expect(parseCsv("a,b,c\n1,,3\n\n,\n")).toEqual([
      ["a", "b", "c"],
      ["1", "", "3"],
    ]);
  });

  it("handles an empty input", () => {
    expect(parseCsv("")).toEqual([]);
  });
});
