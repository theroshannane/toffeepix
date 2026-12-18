import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { findLanding, LANDING_PAGES } from "@/content/landing";
import { fillTokens, pageText, wordCount } from "@/lib/landing";
import { findModel } from "@/lib/models";
import { PAGES, SITE_NAME } from "@/lib/seo";

const SUFFIX = ` · ${SITE_NAME}`;

/** Top-level addresses the app already uses, so a search page can never hide one. */
function appRoutes(): Set<string> {
  const names = new Set<string>();
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      if (entry.name.startsWith("(")) walk(join(dir, entry.name));
      else if (!entry.name.startsWith("[")) names.add(entry.name);
    }
  };
  walk(join(process.cwd(), "src/app"));
  return names;
}

describe("search landing pages", () => {
  it("has a page for every planned slug, each once", () => {
    const slugs = LANDING_PAGES.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs.length).toBeGreaterThanOrEqual(30);
    for (const slug of slugs) expect(slug, slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("never takes an address the app already uses", () => {
    const taken = appRoutes();
    for (const p of LANDING_PAGES) expect(taken.has(p.slug), p.slug).toBe(false);
  });

  it("titles fit a Google result and no two pages share a title, heading or description", () => {
    const all = [...LANDING_PAGES.map((p) => ({ title: p.title, description: p.description })), ...Object.values(PAGES)];
    for (const p of LANDING_PAGES) {
      expect(`${p.title}${SUFFIX}`.length, p.slug).toBeLessThanOrEqual(60);
      expect(p.description.length, p.slug).toBeGreaterThanOrEqual(110);
      expect(p.description.length, p.slug).toBeLessThanOrEqual(160);
    }
    expect(new Set(all.map((p) => p.title)).size).toBe(all.length);
    expect(new Set(all.map((p) => p.description)).size).toBe(all.length);
    expect(new Set(LANDING_PAGES.map((p) => p.h1)).size).toBe(LANDING_PAGES.length);
  });

  it("each page has a quotable answer, real steps, depth and questions", () => {
    for (const p of LANDING_PAGES) {
      const answerWords = fillTokens(p.answer).split(/\s+/).length;
      expect(answerWords, p.slug).toBeGreaterThanOrEqual(30);
      expect(answerWords, p.slug).toBeLessThanOrEqual(90);
      expect(p.steps.length, p.slug).toBeGreaterThanOrEqual(3);
      expect(p.sections.length, p.slug).toBeGreaterThanOrEqual(3);
      expect(p.faqs.length, p.slug).toBeGreaterThanOrEqual(5);
      expect(wordCount(p), p.slug).toBeGreaterThanOrEqual(650);
    }
  });

  it("every price token resolves to a live number", () => {
    for (const p of LANDING_PAGES) for (const text of [...pageText(p), p.description]) expect(() => fillTokens(text), `${p.slug}: ${text.slice(0, 60)}`).not.toThrow();
  });

  it("shows only real models and links only to real pages", () => {
    for (const p of LANDING_PAGES) {
      for (const id of p.models) {
        expect(findModel(id), `${p.slug} ${id}`).toBeDefined();
        expect(id.startsWith("sample-"), `${p.slug} ${id}`).toBe(false);
      }
      for (const slug of p.related) expect(findLanding(slug), `${p.slug} -> ${slug}`).toBeDefined();
      expect(p.related.includes(p.slug), p.slug).toBe(false);
      expect(p.cta.href.startsWith("/"), p.slug).toBe(true);
    }
  });

  it("keeps to the house style: no dashes for asides, no shouting, no hype", () => {
    const banned = /\u2014|!|\b(revolutionary|unleash|seamless|cutting-edge|game-changer|elevate|effortless|stunning)\b/i;
    for (const p of LANDING_PAGES) for (const text of [p.title, p.description, p.h1, ...pageText(p)]) expect(banned.test(text), `${p.slug}: ${text.slice(0, 80)}`).toBe(false);
  });
});
