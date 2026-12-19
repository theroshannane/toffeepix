import { describe, expect, test } from "vitest";
import { MODELS, SIZES, VIDEO_SHAPES, billedMegapixels, creditsToCharge, creditsToReserve, findModel, nearestDuration, objectViews, shrunkSize, videoShape } from "@/lib/models";
import { CREDIT_COST_USD, MIN_GROSS_MARGIN, PACKS, PLANS, creditsFor, findSku } from "@/lib/plans";

describe("prices", () => {
  test.each([...Object.values(PLANS).filter((p) => p.usd > 0), ...PACKS])("$id keeps its margin when every credit is used", (item) => {
    expect(1 - (item.credits * CREDIT_COST_USD) / item.usd).toBeGreaterThanOrEqual(MIN_GROSS_MARGIN);
  });

  test("no model is ever sold below what it costs", () => {
    for (const m of MODELS) for (const aspect of m.aspects) for (const durationSec of m.durations.length ? m.durations : [0]) {
      expect(creditsToReserve(m, { aspect, durationSec }) * CREDIT_COST_USD + 1e-9).toBeGreaterThanOrEqual(m.costUsd({ aspect, durationSec }));
    }
  });

  test("a price that is an exact number of credits is not rounded up", () => {
    expect(creditsFor(0.04)).toBe(5);
    expect(creditsFor(0)).toBe(1);
  });

  test("the overrun held back on H3 is returned when the clip is not longer", () => {
    const m = findModel("h3-turbo-768")!;
    const shape = { aspect: "16:9" as const, durationSec: 5 };
    const reserved = creditsToReserve(m, shape);
    expect(reserved).toBe(29);
    expect(creditsToCharge(m, shape, 5, reserved)).toBe(25);
    expect(creditsToCharge(m, shape, 60, reserved)).toBe(reserved);
  });

  test("durations snap to what the model offers", () => {
    const kling = findModel("kling-v3-pro")!;
    expect(nearestDuration(kling, 15)).toBe(10);
    expect(nearestDuration(kling, 2)).toBe(5);
  });

  test("only real products can be bought", () => {
    expect(findSku("plan-pro")?.credits).toBe(1000);
    expect(findSku("plan-free")).toBeNull();
    expect(findSku("plan-constructor")).toBeNull();
    expect(findSku("pack-500")?.inr).toBe(899);
  });
});

describe("picture tools billed per started megapixel", () => {
  test("a studio picture just over one megapixel is billed as one", () => {
    for (const [w, h] of Object.values(SIZES)) expect(billedMegapixels((w * h) / 1e6)).toBe(1);
  });

  test("a picture well over a whole megapixel is not shrunk", () => {
    expect(billedMegapixels(1.6)).toBe(1.6);
    expect(shrunkSize(1400, 1200)).toEqual([1400, 1200]);
  });

  test("the shrunk size lands just under the megapixels it is billed for, in the same shape", () => {
    for (const [w, h] of [...Object.values(SIZES), [2048, 2048] as [number, number]]) {
      const [sw, sh] = shrunkSize(w, h);
      expect(sw * sh).toBeLessThan(billedMegapixels((w * h) / 1e6) * 1e6);
      expect(sw * sh).toBeGreaterThan(0.97 * billedMegapixels((w * h) / 1e6) * 1e6);
      expect(Math.abs(sw / sh - w / h)).toBeLessThan(0.01);
    }
  });

  test("repaint on a studio picture costs the same as at one megapixel", () => {
    const repaint = findModel("repaint")!;
    expect(creditsToReserve(repaint, { aspect: "1:1", durationSec: 0, mp: billedMegapixels(1.048576) })).toBe(creditsToReserve(repaint, { aspect: "1:1", durationSec: 0, mp: 1 }));
  });
});

describe("video shapes", () => {
  test("every shape a video model makes is kept", () => {
    for (const a of VIDEO_SHAPES) expect(videoShape(a)).toBe(a);
  });

  test("a portrait post becomes a story-shaped video", () => {
    expect(VIDEO_SHAPES).not.toContain("4:5");
    expect(videoShape("4:5")).toBe("9:16");
  });
});

describe("3D object views", () => {
  test("only Draft takes several pictures of the same object", () => {
    expect(objectViews("economy")).toBe(findModel("object-fast")!.maxReferences);
    expect(objectViews("economy")).toBeGreaterThan(1);
    expect(objectViews("standard")).toBe(1);
    expect(objectViews("premium")).toBe(1);
  });
});
