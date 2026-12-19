import { describe, expect, test } from "vitest";
import { rankModels } from "@/server/router";

const all = { available: new Set(["fal", "google", "sandbox"] as const), successRate: {} };
const image = { kind: "image", quality: "economy", aspect: "1:1", durationSec: 0, references: 0 } as const;

describe("router", () => {
  test("matches the quality asked for", () => {
    expect(rankModels(image, all)[0]!.model.id).toBe("z-image-turbo");
    expect(rankModels({ ...image, quality: "standard" }, all)[0]!.model.id).toBe("qwen-image");
    expect(rankModels({ ...image, quality: "premium" }, all)[0]!.model.id).toBe("nano-banana-3-2k");
  });
  test("prefers an open-source model between equals, never over the quality asked for", () => {
    expect(rankModels({ ...image, quality: "standard" }, all)[0]!.model.open).toBe(true);
    expect(rankModels({ ...image, quality: "standard", references: 1 }, all)[0]!.model.id).toBe("nano-banana-3");
    expect(rankModels({ ...image, kind: "video", quality: "standard", aspect: "16:9", durationSec: 6 }, all)[0]!.model.id).toBe("ltx-2.3");
    expect(rankModels({ ...image, kind: "video", quality: "premium", aspect: "16:9", durationSec: 5 }, all)[0]!.model.id).toBe("kling-v3-pro");
    expect(rankModels({ ...image, quality: "standard" }, { ...all, successRate: { "qwen-image": 0.4 } })[0]!.model.id).toBe("nano-banana-3");
  });
  test("never offers a model that cannot take the reference images", () => {
    expect(rankModels({ ...image, references: 1 }, all).map((c) => c.model.id)).not.toContain("z-image-turbo");
  });
  test("never offers a model that cannot do the shape", () => {
    expect(rankModels({ ...image, kind: "video", aspect: "1:1", durationSec: 5 }, all).map((c) => c.model.id)).not.toContain("omni-flash");
  });
  test("steers away from a model that keeps failing", () => {
    expect(rankModels({ ...image, quality: "standard", references: 1 }, { ...all, successRate: { "nano-banana-3": 0.4 } })[0]!.model.id).toBe("nano-banana-2");
  });
  test("samples appear only when nothing real is connected", () => {
    expect(rankModels(image, all).some((c) => c.model.provider === "sandbox")).toBe(false);
    expect(rankModels(image, { ...all, available: new Set(["sandbox"] as const) })[0]!.model.id).toBe("sample-image");
  });
  test("offers nothing when no provider is connected", () => {
    expect(rankModels(image, { ...all, available: new Set() })).toEqual([]);
  });
  test("tools are never picked", () => {
    expect(rankModels({ ...image, quality: "standard", references: 1 }, all).map((c) => c.model.id)).not.toContain("background-remove");
  });

  test("several pictures of a 3D object go to the model that reads them", () => {
    const object = { kind: "model", quality: "premium", aspect: "1:1", durationSec: 0, references: 3 } as const;
    expect(rankModels(object, all).map((c) => c.model.id)).toEqual(["object-fast"]);
    expect(rankModels({ ...object, references: 1 }, all)[0]!.model.id).toBe("object-hunyuan");
  });
});
