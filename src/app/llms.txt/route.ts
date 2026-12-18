import { connection } from "next/server";
import { landingByCategory } from "@/content/landing";
import { CATEGORY_LABEL } from "@/lib/landing";
import { PLANS } from "@/lib/plans";
import { PAGES, SITE_NAME, SOURCE_URL } from "@/lib/seo";
import { env } from "@/server/env";

/** A plain summary of the site for AI assistants and answer engines (the llms.txt convention). */
export async function GET(): Promise<Response> {
  await connection();
  if (!env.allowIndexing) return new Response("Not found", { status: 404 });
  const url = env.appUrl;
  const studio = ["/create", "/motion", "/film", "/sound", "/designs", "/objects", "/worlds", "/marketing", "/copilot", "/characters", "/products"]
    .map((path) => `- [${PAGES[path]?.title}](${url}${path}): ${PAGES[path]?.description}`);
  const tools = landingByCategory().flatMap(([category, pages]) => [`\n## ${CATEGORY_LABEL[category]}\n`, ...pages.map((p) => `- [${p.h1}](${url}/${p.slug}): ${p.description}`)]);
  const body = [
    `# ${SITE_NAME}`,
    "",
    `> ${SITE_NAME} is an online studio for AI images, video, voice, music, 3D objects, short films and ad campaigns. Every piece shows its price in credits before you press make, credits for failed work come back, and plans do not renew by themselves. Every account starts with ${PLANS.free.credits} free credits, once, with no card. The source code is public under the AGPL: ${SOURCE_URL}`,
    "",
    "## Key pages",
    "",
    `- [Pricing](${url}/pricing): ${PAGES["/pricing"]?.description}`,
    `- [All tools](${url}/tools): ${PAGES["/tools"]?.description}`,
    "",
    "## Studios",
    "",
    ...studio,
    ...tools,
    "",
    "## Policies",
    "",
    `- [Terms](${url}/terms)`,
    `- [Privacy](${url}/privacy)`,
    `- [Refund policy](${url}/refund-policy)`,
    `- [Contact](${url}/contact)`,
    "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
