import sharp from "sharp";
import { describe, expect, test } from "vitest";
import { findModel } from "@/lib/models";
import { checkImage } from "@/server/media";
import { falOutputs, falRequest } from "@/server/providers/fal";
import { outputParts } from "@/server/providers/google";
import { isPublicAddress, safeGet } from "@/server/safe-fetch";
import { filePath, isSignatureValid, signedAssetUrl } from "@/server/storage";

describe("web addresses", () => {
  test.each(["127.0.0.1", "10.1.2.3", "172.16.3.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fe80::1", "fc00::1", "::ffff:127.0.0.1", "64:ff9b::7f00:1", "2002:7f00:1::"])("%s is private", (ip) => expect(isPublicAddress(ip)).toBe(false));
  test.each(["8.8.8.8", "9.9.9.9", "2606:4700::1111"])("%s is public", (ip) => expect(isPublicAddress(ip)).toBe(true));
  test.each(["http://127.0.0.1/", "http://[::1]/", "http://2130706433/", "http://0x7f.1/", "file:///etc/passwd", "http://user:pass@example.com/", "http://example.com:5432/", "http://localhost/", "nonsense"])("%s is refused", async (url) => {
    await expect(safeGet(url, { maxBytes: 10, timeoutMs: 3000 })).rejects.toThrow();
  });
});

describe("files", () => {
  test.each(["../etc/passwd", "a/../../b.png", "/etc/passwd", "a/b", "a/b.png/c"])("key %s is refused", (key) => expect(() => filePath(key)).toThrow());

  test("a shared link works once signed, and not after it changes or expires", () => {
    const url = new URL(signedAssetUrl("abc", 60));
    const [e, s] = [url.searchParams.get("e")!, url.searchParams.get("s")!];
    expect(isSignatureValid("abc", e, s)).toBe(true);
    expect(isSignatureValid("abd", e, s)).toBe(false);
    expect(isSignatureValid("abc", String(Number(e) + 1), s)).toBe(false);
    const old = new URL(signedAssetUrl("abc", -5));
    expect(isSignatureValid("abc", old.searchParams.get("e")!, old.searchParams.get("s")!)).toBe(false);
  });

  test("a picture is judged by its contents", async () => {
    await expect(checkImage(Buffer.from("<svg onload=alert(1)>"))).rejects.toThrow();
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="red"/></svg>');
    await expect(checkImage(svg)).rejects.toThrow("Only JPEG");
  });

  test("a blank or wrongly shaped result is rejected", async () => {
    const black = await sharp({ create: { width: 1024, height: 1024, channels: 3, background: "#000" } }).jpeg().toBuffer();
    await expect(checkImage(black, { aspect: "1:1" })).rejects.toThrow("blank");
    const noise = await sharp({ create: { width: 1344, height: 768, channels: 3, background: "#000", noise: { type: "gaussian", mean: 128, sigma: 40 } } }).jpeg().toBuffer();
    await expect(checkImage(noise, { aspect: "9:16" })).rejects.toThrow("shape");
    await expect(checkImage(noise, { aspect: "16:9" })).resolves.toMatchObject({ width: 1344 });
  });
});

describe("providers", () => {
  const job = (modelId: string, references: string[] = []) => ({ id: "j", model: findModel(modelId)!, prompt: "p", aspect: "16:9" as const, durationSec: 5, references: references.map((assetId) => ({ assetId, mime: "image/png", path: "" })), requestId: null, meta: {} });

  test("a picture to start from uses the image-to-video endpoint", () => {
    expect(falRequest(job("kling-v3-pro")).endpoint).toContain("text-to-video");
    const withImage = falRequest(job("kling-v3-pro", ["a"]));
    expect(withImage.endpoint).toContain("image-to-video");
    expect(withImage.body).toMatchObject({ duration: "5", start_image_url: expect.stringContaining("/shared/a?") });
    expect(falRequest(job("h3-turbo-480")).body).toMatchObject({ resolution: "480P", duration: 5, prompt_expansion_mode: "balanced" });
  });

  test("fal results are read whatever they are called", () => {
    expect(falOutputs({ images: [{ url: "https://x/a.jpg" }] })).toEqual({ state: "done", outputs: [{ url: "https://x/a.jpg" }] });
    expect(falOutputs({ video: { url: "https://x/a.mp4" } })).toMatchObject({ state: "done" });
    expect(falOutputs({ images: [{ url: "https://x/a.jpg" }], has_nsfw_concepts: [true] })).toMatchObject({ state: "failed", code: "SAFETY" });
    expect(falOutputs(null)).toMatchObject({ state: "failed", code: "NO_OUTPUT" });
  });

  test("only what Gemini made is used, not what was sent to it", () => {
    const data = { steps: [{ type: "user_input", content: [{ type: "image", data: "mine" }] }, { type: "model_output", content: [{ type: "image", data: "theirs" }] }] };
    expect(outputParts(data, "image").map((p) => p.data)).toEqual(["theirs"]);
  });
});
