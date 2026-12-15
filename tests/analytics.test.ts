import { NextRequest } from "next/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import { isAnalyticsCookie, isMeasurementId, readChoice, tagUrl } from "@/lib/analytics";
import { proxy } from "@/proxy";
import { env } from "@/server/env";

afterEach(() => vi.unstubAllEnvs());

describe("Google Analytics", () => {
  test("only a G- measurement ID turns it on", () => {
    expect(isMeasurementId("G-XRELBMBFXL")).toBe(true);
    for (const bad of ["", "UA-12345-1", "GTM-MSTNBXM3", "G-", "g-abc1234", "G-ABC123\"><script>"]) expect(isMeasurementId(bad)).toBe(false);
    vi.stubEnv("GA_MEASUREMENT_ID", " G-XRELBMBFXL ");
    expect(env.gaMeasurementId).toBe("G-XRELBMBFXL");
    vi.stubEnv("GA_MEASUREMENT_ID", "GTM-MSTNBXM3");
    expect(env.gaMeasurementId).toBe("");
  });

  test("a saved answer is read back only when it is yes or no", () => {
    expect(readChoice("yes")).toBe("yes");
    expect(readChoice("no")).toBe("no");
    expect(readChoice(null)).toBeNull();
    expect(readChoice("maybe")).toBeNull();
  });

  test("its cookies are recognised so saying no can remove them", () => {
    expect(isAnalyticsCookie("_ga")).toBe(true);
    expect(isAnalyticsCookie("_ga_XRELBMBFXL")).toBe(true);
    expect(isAnalyticsCookie("better-auth.session_token")).toBe(false);
    expect(tagUrl("G-XRELBMBFXL")).toBe("https://www.googletagmanager.com/gtag/js?id=G-XRELBMBFXL");
  });

  test("the page policy lets the tag send visits but keeps scripts to our own", () => {
    const policy = proxy(new NextRequest("https://toffeepix.com/")).headers.get("Content-Security-Policy") ?? "";
    const part = (name: string) => policy.split("; ").find((p) => p.startsWith(`${name} `)) ?? "";
    expect(part("connect-src")).toContain("https://*.google-analytics.com");
    expect(part("img-src")).toContain("https://*.googletagmanager.com");
    expect(part("script-src")).toContain("'strict-dynamic'");
    expect(part("script-src")).not.toContain("googletagmanager");
  });
});
