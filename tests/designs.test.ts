import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { brightness, colorFor, copyOf, FIRST_STYLE, FORMAT_IDS, FORMATS, NO_COPY, paletteFrom, pictureOf, type Copy, type TextLayer } from "@/lib/design";
import { compose, LAYOUT_IDS, newPage, rearrange } from "@/lib/layouts";
import { schema } from "@/server/db/client";
import { newKey, picture, startApp, type TestApp } from "./api-helpers";

const SHORT: Copy = { ...NO_COPY, headline: "Slow mornings", cta: "Shop now", kicker: "New" };
const LONG: Copy = { kicker: "This weekend only", headline: "Hand-poured candles that burn for forty hours in every room of your home", body: "Made in small batches in Mumbai from soy wax and cotton. Pick one of six scents, or take all of them home in a gift box this month.", cta: "See all six scents", number: "₹799", points: [{ title: "Forty hours", text: "Enough for a month of quiet evenings at home" }, { title: "Soy wax", text: "Burns clean, without smoke on the walls" }, { title: "Cotton wick", text: "" }, { title: "Six scents", text: "Fig, rose, tea, oud, rain and cedar" }] };

describe("layouts", () => {
  for (const format of FORMAT_IDS) for (const layout of LAYOUT_IDS) for (const [name, copy] of [["short", SHORT], ["long", LONG]] as const) it(`${layout} keeps ${name} words on a ${format}`, () => {
    const [w, h] = FORMATS[format].size;
    const { layers } = compose(layout, copy, format, { logoId: "x" });
    const text = layers.filter((l): l is TextLayer => l.kind === "text");
    for (const l of layers) {
      expect(l.x, `${l.role} left`).toBeGreaterThanOrEqual(0);
      expect(l.y, `${l.role} top`).toBeGreaterThanOrEqual(0);
      expect(l.x + l.w, `${l.role} right`).toBeLessThanOrEqual(w + 1);
      expect(l.y + l.h, `${l.role} bottom`).toBeLessThanOrEqual(h + 1);
      expect(Number.isFinite(l.x + l.y + l.w + l.h)).toBe(true);
    }
    for (const [i, a] of text.entries()) for (const b of text.slice(i + 1)) {
      const apart = a.x + a.w <= b.x + 1 || b.x + b.w <= a.x + 1 || a.y + a.h <= b.y + 1 || b.y + b.h <= a.y + 1;
      expect(apart, `${a.role} over ${b.role}`).toBe(true);
    }
    expect(text.some((l) => l.text === copy.headline)).toBe(true);
  });

  it("keeps words, picture and anything added by hand when the layout changes", () => {
    const page = newPage("portrait", FIRST_STYLE, "cover", LONG, "One", "A candle");
    const id = crypto.randomUUID();
    const edited = { ...page, layers: [...page.layers.map((l) => (l.kind === "picture" && l.role === "picture" ? { ...l, assetId: id } : l)), { kind: "text", id: "mine", text: "Added", font: "body", size: 30, weight: 400, color: "ink", align: "left", valign: "top", leading: 1.3, x: 540, y: 675, w: 200, h: 50 } as TextLayer] };
    const next = rearrange(edited, FIRST_STYLE, { layout: "split", format: "story" });
    expect(copyOf(next).headline).toBe(LONG.headline);
    expect(pictureOf(next)!.assetId).toBe(id);
    expect(next.layers.find((l) => l.id === "mine")).toMatchObject({ x: 540, y: 960 });
  });
});

describe("colours", () => {
  it("builds a palette from brand colours", () => {
    const made = paletteFrom(["#f8f5f0", "#0f1b12", "#d6402b"])!;
    expect(made).toMatchObject({ accent: "#d6402b", ink: "#0f1b12", paper: "#f8f5f0" });
    expect(brightness(made.soft)).toBeGreaterThan(0.7);
    expect(paletteFrom(["nope"])).toBeNull();
  });
  it("picks readable words for the main colour", () => {
    const on = (accent: string) => colorFor("on-accent", { colors: { ...FIRST_STYLE.colors, accent } });
    expect(on("#2563eb")).toBe("#ffffff");
    expect(on("#ffd84d")).toBe("#111827");
  });
});

describe("designs", () => {
  let app: TestApp;
  beforeEach(async () => { app = await startApp(); });
  const make = async (json: Record<string, unknown> = {}, as = "ana"): Promise<string> => (await app.call("/designs", { as, json: { words: "Posts about our new candles", count: 4, ...json } })).data.id;
  const get = async (id: string, as = "ana") => (await app.call(`/designs/${id}`, { as })).data;

  it("writes pages in the brand's colours", async () => {
    const brand = await app.call("/brands", { as: "ana", json: { name: "Terra", colors: ["#c2512f", "#2b1d16"], fonts: "editorial", rules: "Never shout" } });
    expect(brand.status).toBe(201);
    const design = await get(await make({ brandId: brand.data.id, format: "story" }));
    expect(design.content.pages).toHaveLength(4);
    expect(design.content.pages[0].format).toBe("story");
    expect(design.content.style).toMatchObject({ fonts: "editorial", colors: { accent: "#c2512f" } });
  });

  it("saves edits and refuses bad ones", async () => {
    const id = await make();
    const { content } = await get(id);
    const good = { ...content, pages: content.pages.slice(0, 1) };
    expect((await app.call(`/designs/${id}`, { as: "ana", method: "PUT", json: { title: "Mine", content: good } })).status).toBe(200);
    expect((await get(id)).content.pages).toHaveLength(1);
    expect((await app.call(`/designs/${id}`, { as: "ana", method: "PUT", json: { content: { ...content, style: { ...content.style, fonts: "comic" } } } })).status).toBe(400);
    const file = (await app.upload("ben", await picture())).data;
    const stolen = { ...good, style: { ...good.style, logoId: file.id } };
    expect((await app.call(`/designs/${id}`, { as: "ana", method: "PUT", json: { content: stolen } })).status).toBe(404);
  });

  it("makes the pictures at the price it quoted", async () => {
    const id = await make();
    const { content } = await get(id);
    const pageIds = content.pages.filter((p: { picturePrompt: string }) => p.picturePrompt).map((p: { id: string }) => p.id);
    const price = (await app.call(`/designs/${id}/pictures/price`, { as: "ana", json: { pageIds } })).data;
    const before = (await get(id)).balance;
    const idempotencyKey = newKey();
    const made = await app.call(`/designs/${id}/pictures`, { as: "ana", json: { pageIds, idempotencyKey } });
    expect(made.status).toBe(201);
    await app.call(`/designs/${id}/pictures`, { as: "ana", json: { pageIds, idempotencyKey } });
    await app.runAll();
    const after = await get(id);
    expect(before - after.balance).toBe(price.total);
    expect(after.jobs.map((j: { pageId: string }) => j.pageId).sort()).toEqual([...pageIds].sort());
    const [card] = (await app.call("/designs", { as: "ana" })).data;
    expect(card.picture).toBe(after.jobs.find((j: { pageId: string }) => j.pageId === pageIds[0]).asset.id);
  });

  it("shows the product as it is", async () => {
    const photo = (await app.upload("ana", await picture())).data;
    const product = (await app.call("/products", { as: "ana", json: { name: "Mug" } })).data;
    await app.call(`/products/${product.id}`, { as: "ana", method: "PUT", json: { name: "Mug", facts: "300 ml", references: [photo.id] } });
    const id = await make({ productId: product.id, count: 1 });
    const [page] = (await get(id)).content.pages;
    await app.call(`/designs/${id}/pictures`, { as: "ana", json: { pageIds: [page.id], idempotencyKey: newKey() } });
    const [job] = await app.db.select().from(schema.jobs).where(eq(schema.jobs.designId, id));
    expect(job!.input).toMatchObject({ references: [photo.id] });
    expect((job!.input as { sent: string }).sent).toContain("Keep its shape");
  });

  it("offers other wordings without changing anything", async () => {
    const id = await make();
    const before = await get(id);
    const { data, status } = await app.call(`/designs/${id}/rewrite`, { as: "ana", json: { pageId: before.content.pages[0].id, count: 2 } });
    expect(status).toBe(200);
    expect(data).toHaveLength(2);
    expect((await get(id)).content).toEqual(before.content);
  });

  it("keeps one person's designs from another", async () => {
    const id = await make();
    for (const [path, method, json] of [[`/designs/${id}`, "GET"], [`/designs/${id}`, "PUT", { title: "x" }], [`/designs/${id}`, "DELETE"], [`/designs/${id}/pictures/price`, "POST", { pageIds: ["a"] }]] as const) expect((await app.call(path, { as: "ben", method, json })).status).toBe(404);
  });
});
