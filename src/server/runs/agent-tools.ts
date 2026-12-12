import { and, eq, isNotNull, sql } from "drizzle-orm";
import { z } from "zod";
import { AGENT_TOOLS, MAX_MEMORY, type AgentTool } from "@/lib/agents";
import type { DesignSet } from "@/lib/design";
import { ASPECTS } from "@/lib/models";
import { VOICE_IDS } from "@/lib/sound";
import { FLOW_TOOLS, type AgentRun, type Turn } from "@/lib/workflow";
import { searchAssets } from "../brain";
import { schema, type Db } from "../db/client";
import { draftDesign, styleFrom } from "../designs";
import { AppError } from "../errors";
import type { Actor } from "../jobs";
import { readSite } from "../site-reader";
import { editOrder, filesOf, isBlocked, joinOrder, pictureOrder, placeOrder, priceOf, soundOrder, videoOrder, type Asset, type Order } from "./orders";
import type { Run } from "./store";
import { describeFiles } from "./words";

const { agents, brands, characters, designs, products } = schema;
const MOST_FOUND = 12;
const MOST_WORDS = 5000;

/** What an agent fills in to use a tool. Everything it does not need is left empty. */
export const ToolInput = z.object({
  words: z.string().describe("The text the tool needs. read_site: the address. find_files: what to look for. look: a question about the files. make_picture and make_video: the full instruction. make_sound: what to say, or what it sounds like. edit_file: what to change. make_posts: what the posts are about, with every fact they may use. join_film: a title. remember: the note. ask_person: the question. finish: your full answer."),
  files: z.array(z.string()).describe("Short names of files, such as f1. make_picture: pictures to start from. make_video: one picture to bring to life. join_film: clips in order, then the voice and music. finish: the files that are the result."),
  aspect: z.enum(ASPECTS).describe("Shape, for things that have one"),
  quality: z.enum(["economy", "standard", "premium"]).describe("economy for drafts"),
  sound: z.enum(["voice", "music", "sound"]).describe("Only for make_sound"),
  voice: z.enum(VOICE_IDS).describe("Only for make_sound"),
  edit: z.enum(FLOW_TOOLS.map((t) => t.id) as [string, ...string[]]).describe(`Only for edit_file. ${FLOW_TOOLS.map((t) => `${t.id}: ${t.about}`).join(" ")}`),
  seconds: z.number().describe("Length, for video and music"),
  count: z.number().describe("How many posts, for make_posts"),
});
export type ToolInput = z.infer<typeof ToolInput>;

/** Every file a run has seen, in order. The agent calls them f1, f2 and so on. */
export const seenFiles = (c: Pick<AgentRun, "files" | "turns">): string[] => [...new Set([...c.files, ...c.turns.flatMap((t) => t.files)])];
export const nameOf = (c: Pick<AgentRun, "files" | "turns">, id: string): string => `f${seenFiles(c).indexOf(id) + 1}`;
export const idsFrom = (c: Pick<AgentRun, "files" | "turns">, names: readonly string[]): string[] => { const all = seenFiles(c); return [...new Set(names.flatMap((n) => all[Number(/^f(\d+)$/i.exec(n.trim())?.[1] ?? 0) - 1] ?? []))]; };

export interface Act { db: Db; run: Run; who: Actor; content: AgentRun; turn: Turn; index: number }
export type Came = Partial<Turn>;
const said = (text: string, files: string[] = []): Came => ({ status: "done", text: text.slice(0, MOST_WORDS), files });

const line = (f: Asset, c: AgentRun, extra: readonly string[]): string => `${nameOf({ files: c.files, turns: [...c.turns, { files: extra } as Turn] }, f.id)}: ${f.kind}, "${f.title}"${f.caption ? `, ${f.caption}` : ""}${f.durationMs ? `, ${Math.round(f.durationMs / 1000)} s` : ""}${f.approvedAt ? ", approved" : ""}`;

async function brandNotes(db: Db, workspaceId: string): Promise<string> {
  const [b, p, c] = await Promise.all([db.select().from(brands).where(eq(brands.workspaceId, workspaceId)).limit(5), db.select().from(products).where(eq(products.workspaceId, workspaceId)).limit(10), db.select().from(characters).where(eq(characters.workspaceId, workspaceId)).limit(10)]);
  const parts = [
    ...b.map((x) => `Brand: ${x.name}. ${x.description} Customers: ${x.audience || "not said"}. Tone: ${x.tone || "not said"}. Look: ${x.visualStyle || "not said"}. Colours: ${x.colors.join(", ") || "not said"}. Rules: ${x.rules || "none"}.`),
    ...p.map((x) => `Product: ${x.name}. ${x.facts}`), ...c.map((x) => `Character: ${x.name}. ${x.appearance} ${x.clothing}`),
  ];
  return parts.length > 0 ? parts.join("\n") : "Nothing is saved yet: no brand, products or characters.";
}

/** Uses credits: asks first if the agent must, and never goes past what the run may spend. */
async function spend(a: Act, order: Order): Promise<Came> {
  const { content, turn } = a;
  const mustAsk = turn.input.approved !== true && (content.agent.asks === "always" || (content.agent.asks === "once" && !content.agreed));
  if (mustAsk) { const price = await priceOf(a.db, order); return { status: "asking", ask: { why: "money", text: `${turn.say} It costs ${price} ${price === 1 ? "credit" : "credits"}.`, credits: price } }; }
  const job = await placeOrder(a.db, a.who, a.run, `t:${a.turn.at}`, order);
  if (!isBlocked(job)) return { status: "running", jobIds: [job.id] };
  if (job.why === "busy") return { status: "failed", text: "Too many things are being made at once. Try something else, or try again." };
  return { status: "asking", ask: { why: "money", text: job.text, credits: job.price } };
}

const inputOf = (a: Act): ToolInput => a.turn.input as unknown as ToolInput;
const files = (a: Act): string[] => idsFrom(a.content, inputOf(a).files);
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, Number.isFinite(n) ? n : low));

const USE: Record<AgentTool, (a: Act) => Promise<Came>> = {
  read_site: async (a) => said((await readSite(inputOf(a).words.trim())) || "That page has no words that can be read."),
  find_files: async (a) => {
    const found = await searchAssets(a.db, a.run.workspaceId, inputOf(a).words, MOST_FOUND);
    const ids = found.map((f) => f.id);
    return found.length > 0 ? said(found.map((f) => line(f, a.content, ids)).join("\n"), ids) : said("Nothing in the library matches.");
  },
  look: async (a) => said(await describeFiles(inputOf(a).words, await filesOf(a.db, a.run.workspaceId, files(a)))),
  read_brand: async (a) => said(await brandNotes(a.db, a.run.workspaceId)),
  make_picture: async (a) => spend(a, await pictureOrder(a.db, a.run.workspaceId, { prompt: inputOf(a).words, files: files(a), aspect: inputOf(a).aspect, quality: inputOf(a).quality })),
  make_video: async (a) => spend(a, await videoOrder(a.db, a.run.workspaceId, { prompt: inputOf(a).words, files: files(a), aspect: inputOf(a).aspect, quality: inputOf(a).quality, seconds: clamp(inputOf(a).seconds, 5, 10) })),
  make_sound: async (a) => spend(a, soundOrder({ use: inputOf(a).sound, text: inputOf(a).words, voice: inputOf(a).voice, seconds: clamp(inputOf(a).seconds, 3, 120) })),
  edit_file: async (a) => {
    const [assetId] = files(a);
    if (!assetId) throw new AppError("INVALID", "Say which file to edit.");
    return spend(a, await editOrder(a.db, a.run.workspaceId, { tool: inputOf(a).edit, assetId, words: inputOf(a).words, quality: inputOf(a).quality }));
  },
  make_posts: async (a) => {
    const [brand] = await a.db.select().from(brands).where(and(eq(brands.workspaceId, a.run.workspaceId), isNotNull(brands.name))).limit(1);
    const style = styleFrom(brand ?? null);
    const made = await draftDesign({ words: inputOf(a).words.slice(0, 2000), format: "portrait", count: clamp(Math.round(inputOf(a).count), 1, 10), language: "the language of the request", notes: "" }, style, brand ?? null);
    const content = { brief: inputOf(a).words.slice(0, 2000), style, brandId: brand?.id ?? null, productId: null, lookId: null, pages: made.pages } as DesignSet;
    const [row] = await a.db.insert(designs).values({ workspaceId: a.run.workspaceId, userId: a.who.userId, projectId: a.run.projectId, title: made.title, content: content as unknown as Record<string, unknown> }).returning({ id: designs.id });
    return said(`Laid out ${made.pages.length} ${made.pages.length === 1 ? "post" : "posts"} called "${made.title}". The person can open and change them at /designs/${row!.id}`);
  },
  join_film: async (a) => {
    const chosen = await filesOf(a.db, a.run.workspaceId, files(a));
    const sounds = chosen.filter((f) => f.kind === "audio");
    const music = sounds.find((f) => f.details.use === "music");
    const order = await joinOrder(a.db, a.run.workspaceId, { files: chosen.map((f) => f.id), voice: sounds.filter((f) => f !== music).slice(0, 1).map((f) => f.id), music: music ? [music.id] : [], aspect: inputOf(a).aspect, keepSound: sounds.length === 0, title: inputOf(a).words || a.run.title });
    const job = await placeOrder(a.db, a.who, a.run, `t:${a.turn.at}`, order);
    return isBlocked(job) ? { status: "failed", text: job.text } : { status: "running", jobIds: [job.id] };
  },
  remember: async (a) => {
    if (!a.run.agentId) return said("Only agents you have made your own copy of can keep notes.");
    await a.db.update(agents).set({ memory: sql`left(${agents.memory} || ${`- ${inputOf(a).words.trim().slice(0, 400)}\n`}, ${MAX_MEMORY})` }).where(and(eq(agents.id, a.run.agentId), eq(agents.workspaceId, a.run.workspaceId)));
    return said("Noted for next time.");
  },
  ask_person: async (a) => ({ status: "asking", ask: { why: "question", text: inputOf(a).words.slice(0, 1000) || "What would you like?", files: files(a) } }),
};

/** Does what the agent chose, if it is allowed to. */
export async function act(a: Act): Promise<Came> {
  if (!Object.hasOwn(AGENT_TOOLS, a.turn.tool) || !a.content.agent.tools.includes(a.turn.tool)) return { status: "failed", text: "This agent is not allowed to do that." };
  return USE[a.turn.tool as AgentTool](a);
}
