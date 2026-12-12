import { describe, expect, test } from "vitest";
import { MODELS, creditsToCharge, creditsToReserve, findModel, nearestDuration } from "@/lib/models";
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
