import { describe, expect, test } from "vitest";
import { safeNext, tokenInPath } from "@/server/invites";

describe("where people go after signing in", () => {
  test("only paths on this site", () => {
    expect(safeNext("/join/abc")).toBe("/join/abc");
    expect(safeNext("//evil.example")).toBe("/home");
    expect(safeNext("https://evil.example")).toBe("/home");
    expect(safeNext("/home?x=<script>")).toBe("/home");
    expect(safeNext(undefined)).toBe("/home");
  });
  test("finds an invite in a join path", () => {
    expect(tokenInPath(`/join/${"a".repeat(32)}`)).toBe("a".repeat(32));
    expect(tokenInPath("/join/short")).toBeNull();
    expect(tokenInPath("/home")).toBeNull();
  });
});
