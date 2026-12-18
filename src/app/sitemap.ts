import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { LANDING_PAGES } from "@/content/landing";
import { PAGES } from "@/lib/seo";
import { env } from "@/server/env";

/** Pages anyone can open without an account: the ones with search details. Someone's own work never goes in here. */
const PUBLIC_PAGES = [...Object.keys(PAGES).map((path) => (path === "/" ? "" : path)), ...LANDING_PAGES.map((p) => `/${p.slug}`)];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  if (!env.allowIndexing) return [];
  return PUBLIC_PAGES.map((path) => ({ url: `${env.appUrl}${path || "/"}`, changeFrequency: path ? "weekly" : "daily", priority: path ? 0.7 : 1 }));
}
