import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { env } from "@/server/env";

/** Search engines may read the public pages once ALLOW_INDEXING is on; before that, nothing. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  if (!env.allowIndexing) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/join/", "/review/"] }, sitemap: `${env.appUrl}/sitemap.xml` };
}
