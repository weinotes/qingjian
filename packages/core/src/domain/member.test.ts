import { describe, expect, it } from "vitest";

import { formatFenAsYuan, formatMemberNo, parseYuanToFen } from "./member";

describe("member helpers", () => {
  it("formats member numbers", () => {
    expect(formatMemberNo(1, 2026)).toBe("QJ-2026-0001");
    expect(formatMemberNo(1234, 2027)).toBe("QJ-2027-1234");
    expect(() => formatMemberNo(0, 2026)).toThrow(RangeError);
  });

  it("parses yuan to fen safely", () => {
    expect(parseYuanToFen("120")).toBe(12000);
    expect(parseYuanToFen("99.5")).toBe(9950);
    expect(parseYuanToFen("0.01")).toBe(1);
    expect(parseYuanToFen("-1")).toBeNull();
    expect(parseYuanToFen("12.345")).toBeNull();
    expect(parseYuanToFen("abc")).toBeNull();
    expect(parseYuanToFen("")).toBeNull();
  });

  it("formats fen back to yuan", () => {
    expect(formatFenAsYuan(12000)).toBe("120.00");
    expect(formatFenAsYuan(1)).toBe("0.01");
  });
});
