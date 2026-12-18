import { afterEach, describe, expect, it, vi } from "vitest";
import { PAGES, pageMetadata, SITE_NAME } from "@/lib/seo";
import { env } from "@/server/env";

const SUFFIX = ` · ${SITE_NAME}`;
const entries = Object.entries(PAGES);

describe("search details for public pages", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("every title fits in a Google result once the site name is added", () => {
    for (const [path, page] of entries) {
      const shown = path === "/" ? page.title : `${page.title}${SUFFIX}`;
      expect(shown.length, path).toBeLessThanOrEqual(60);
    }
  });

  it("every description is long enough to help and short enough not to be cut", () => {
    for (const [path, page] of entries) {
      expect(page.description.length, path).toBeGreaterThanOrEqual(70);
      expect(page.description.length, path).toBeLessThanOrEqual(160);
    }
  });

  it("no two pages share a title or a description", () => {
    expect(new Set(entries.map(([, p]) => p.title)).size).toBe(entries.length);
    expect(new Set(entries.map(([, p]) => p.description)).size).toBe(entries.length);
  });

  it("each page points search engines at its own address and carries a share card", () => {
    const meta = pageMetadata("/create");
    expect(meta.alternates?.canonical).toBe("/create");
    expect(meta.openGraph?.url).toBe("/create");
    expect(meta.openGraph?.images).toEqual([expect.objectContaining({ url: "/opengraph-image", width: 1200, height: 630 })]);
    expect(meta.title).toBe(PAGES["/create"]?.title);
  });

  it("the home page title is used as it is, without the site name added again", () => {
    expect(pageMetadata("/").title).toEqual({ absolute: PAGES["/"]?.title });
  });

  it("an IndexNow key is only used when it looks like one", () => {
    vi.stubEnv("INDEXNOW_KEY", "4f1c9e2a7b3d4e5f8a9b0c1d2e3f4a5b");
    expect(env.indexNowKey).toBe("4f1c9e2a7b3d4e5f8a9b0c1d2e3f4a5b");
    vi.stubEnv("INDEXNOW_KEY", "../etc/passwd");
    expect(env.indexNowKey).toBe("");
    vi.stubEnv("INDEXNOW_KEY", "short");
    expect(env.indexNowKey).toBe("");
  });
});
