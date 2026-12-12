import { safeGet } from "./safe-fetch";

const MAX_TEXT = 6_000;
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };

const plain = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&(#?\w+);/g, (whole, name: string) => ENTITIES[name] ?? whole).replace(/\s+/g, " ").trim();
const attribute = (html: string, name: string) => new RegExp(`<meta[^>]+(?:name|property)=["']${name}["'][^>]*content=["']([^"']+)`, "i").exec(html)?.[1] ?? "";

/** The readable words of a page: title, description, headings and paragraphs. */
export function readableText(html: string): string {
  const body = html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|noscript|svg|template|iframe|nav|footer)\b[\s\S]*?<\/\1>/gi, " ");
  const pieces = [...body.matchAll(/<(h[1-3]|p|li)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => plain(m[2]!)).filter((t) => t.length > 2);
  const title = plain(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "");
  return [...new Set([title, plain(attribute(html, "description")), plain(attribute(html, "og:description")), ...pieces])].filter(Boolean).join("\n").slice(0, MAX_TEXT);
}

export async function readSite(address: string): Promise<string> {
  const url = /^https?:\/\//i.test(address) ? address : `https://${address}`;
  const page = await safeGet(url, { maxBytes: 2 * 1024 * 1024, timeoutMs: 12_000 });
  return page.mime.startsWith("text/html") || page.mime === "application/xhtml+xml" ? readableText(page.bytes.toString("utf8")) : "";
}
