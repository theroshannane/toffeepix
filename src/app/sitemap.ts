import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { env } from "@/server/env";

/** Pages anyone can open without an account. Someone's own work never goes in here. */
const PUBLIC_PAGES = ["", "/pricing", "/create", "/motion", "/film", "/sound", "/designs", "/objects", "/worlds", "/marketing", "/copilot", "/workflows", "/agents", "/templates", "/characters", "/products", "/looks", "/terms", "/privacy", "/refund-policy", "/contact"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  if (!env.allowIndexing) return [];
  return PUBLIC_PAGES.map((path) => ({ url: `${env.appUrl}${path || "/"}`, changeFrequency: path ? "weekly" : "daily", priority: path ? 0.7 : 1 }));
}
