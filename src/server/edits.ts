import { and, eq, inArray, isNull } from "drizzle-orm";
import { findModel, nearestAspect, type Aspect, type Kind, type Quality, billedMegapixels } from "@/lib/models";
import { findTool, type Tool } from "@/lib/tools";
import { schema, type Db, type Executor } from "./db/client";
import { AppError } from "./errors";
import type { NewJob } from "./jobs";
import { availableProviders } from "./providers";
import type { Sides } from "./providers/types";

const { assets } = schema;
type Asset = typeof assets.$inferSelect;

export interface EditAsk {
  tool: string; assetId: string; words: string; quality: Quality;
  aspect?: Aspect; seconds?: number;
  /** A painted mask, as a file of its own. */
  maskId?: string;
  /** The voice, the movement, or a second picture. */
  otherId?: string;
  agreed?: boolean;
}

const MAX_BYTES = 50 * 1024 * 1024;
const MAX_OUT_MP = 4;
const MAX_ADD = 2048;
const MAX_UPSCALE_MP = 6;
const SAMPLE: Partial<Record<Kind, string>> = { image: "sample-image", video: "sample-video" };

const invalid = (message: string) => new AppError("INVALID", message);

async function load(db: Executor, workspaceId: string, id: string, what: string): Promise<Asset> {
  const [found] = await db.select().from(assets).where(and(eq(assets.id, id), eq(assets.workspaceId, workspaceId), isNull(assets.deletedAt)));
  if (!found) throw new AppError("NOT_FOUND", what);
  return found;
}

/** The first connected model made for this tool. A sample stands in when nothing is connected. */
export function modelFor(tool: Tool, quality: Quality): string | undefined {
  if (tool.models.length === 0) return undefined;
  const open = availableProviders();
  const wanted = tool.id === "motion" && quality === "economy" ? ["motion-lite", ...tool.models] : tool.models;
  const real = wanted.find((id) => open.has(findModel(id)!.provider));
  const sample = open.has("sandbox") ? SAMPLE[tool.makes] : undefined;
  if (!real && !sample) throw new AppError("NO_MODEL", `${tool.name} needs a model that is not connected yet.`);
  return real ?? sample;
}

/** How far to reach on each side to get a new shape, with the picture in the middle. */
export function sidesFor(width: number, height: number, aspect: Aspect): Sides {
  const [w, h] = aspect.split(":").map(Number) as [number, number];
  const ratio = w / h;
  const across = Math.max(0, Math.round(height * ratio) - width);
  const down = across > 0 ? 0 : Math.max(0, Math.round(width / ratio) - height);
  return { left: Math.floor(across / 2), right: Math.ceil(across / 2), top: Math.floor(down / 2), bottom: Math.ceil(down / 2) };
}

const mp = (w: number, h: number) => (w * h) / 1e6;

type Piece = Partial<NewJob>;

/** Checks and settings that only some picture tools need. */
function pictureTool(tool: Tool, source: Asset, aspect: Aspect | undefined): Piece {
  const [w, h] = [source.width ?? 1024, source.height ?? 1024];
  if (tool.id === "upscale" && mp(w, h) > MAX_UPSCALE_MP) throw invalid("This picture is already large enough to print.");
  if (tool.id === "repaint") return { mp: billedMegapixels(mp(w, h)) };
  if (tool.id !== "expand") return {};
  if (!aspect) throw invalid("Choose a shape.");
  const expand = sidesFor(w, h, aspect);
  const [outW, outH] = [w + expand.left + expand.right, h + expand.top + expand.bottom];
  if (outW === w && outH === h) throw invalid("It is already that shape.");
  if (Math.max(...Object.values(expand)) > MAX_ADD || mp(outW, outH) > MAX_OUT_MP) throw invalid("That would be too big. Try a smaller picture.");
  return { expand, mp: mp(w, h) + mp(outW, outH), aspect };
}

function assertClip(clip: Asset, tool: Tool): number {
  const seconds = (clip.durationMs ?? 0) / 1000;
  // A clip may run a little past its stated length.
  if (tool.maxSeconds && seconds > tool.maxSeconds + 0.4) throw invalid(`This works on clips up to ${tool.maxSeconds} seconds. Yours is ${Math.round(seconds)}.`);
  if (clip.bytes > MAX_BYTES) throw invalid("That video file is too large for this.");
  return Math.max(1, Math.ceil(seconds));
}

/** The other file a tool needs: a mask, a voice, a movement or a second picture. */
async function companion(db: Executor, workspaceId: string, tool: Tool, source: Asset, ask: EditAsk, quoting: boolean): Promise<Piece> {
  if (tool.needs === "mask") {
    if (!ask.maskId && quoting) return {};
    if (!ask.maskId) throw invalid("Brush over the part to change.");
    const mask = await load(db, workspaceId, ask.maskId, "The brushed part is missing");
    if (mask.kind !== "image" || mask.width !== source.width || mask.height !== source.height) throw invalid("The brushed part does not fit this picture.");
    return { files: { mask: mask.id } };
  }
  if (tool.needs === "audio") {
    const voice = ask.otherId ? await load(db, workspaceId, ask.otherId, "The voice is missing") : null;
    if (!voice && quoting) return { files: { video: source.id } };
    if (voice?.kind !== "audio") throw invalid("Choose a voice.");
    const seconds = Math.max(assertClip(source, tool), Math.ceil((voice.durationMs ?? 0) / 1000));
    if (seconds > (tool.maxSeconds ?? seconds)) throw invalid(`Keep the voice under ${tool.maxSeconds} seconds.`);
    return { files: { video: source.id, audio: voice.id }, durationSec: seconds };
  }
  if (tool.needs === "video") {
    const move = ask.otherId ? await load(db, workspaceId, ask.otherId, "The movement is missing") : null;
    if (move?.kind !== "video") throw invalid("Choose a video to copy the movement from.");
    return { files: { video: move.id }, durationSec: assertClip(move, tool) };
  }
  return {};
}

/** Turns "change this file like so" into a job. A quote may be asked for before every piece is chosen. */
export async function planEdit(db: Db, workspaceId: string, ask: EditAsk, { quoting = false } = {}): Promise<Omit<NewJob, "idempotencyKey">> {
  const tool = findTool(ask.tool);
  if (!tool) throw invalid("That tool does not exist.");
  const source = await load(db, workspaceId, ask.assetId, "File not found");
  if (source.kind !== tool.source) throw invalid(`${tool.name} works on ${tool.source === "image" ? "pictures" : "videos"}.`);
  const isClip = tool.source === "video";
  const clipSeconds = isClip ? assertClip(source, tool) : 0;
  const extra = await companion(db, workspaceId, tool, source, ask, quoting);
  const aspect = tool.shapes && ask.aspect ? ask.aspect : nearestAspect(source.width, source.height);
  if (tool.shapes && ask.aspect && !tool.shapes.includes(ask.aspect)) throw invalid("That shape is not offered.");
  const second = !isClip && tool.models.length === 0 && ask.otherId ? await load(db, workspaceId, ask.otherId, "The second picture is missing") : null;
  if (second && second.kind !== "image") throw invalid("The second file must be a picture.");

  const words = ask.words.trim();
  return {
    kind: tool.makes, quality: ask.quality, modelId: modelFor(tool, ask.quality), prompt: words, aspect, durationSec: tool.seconds ? (ask.seconds ?? tool.seconds[0]!) : clipSeconds,
    references: isClip ? [] : [source.id, ...(second ? [second.id] : [])], title: source.title, tool: tool.id, parentId: source.id, projectId: source.projectId,
    ...(tool.ask ? { sent: tool.ask(words) } : {}), ...(isClip ? { files: { video: source.id } } : {}), ...pictureTool(tool, source, ask.aspect), ...extra,
  };
}

/** What must be said or ticked before an edit may start. */
export function assertReady(ask: EditAsk): void {
  const tool = findTool(ask.tool)!;
  if (tool.words?.needed && ask.words.trim().length < 2) throw invalid(tool.words.label);
  if (tool.agree && !ask.agreed) throw invalid("Confirm that you have the right to use this person's likeness.");
}

/* ---------- Versions ---------- */

const MOST_STEPS = 20;
const MOST_VERSIONS = 60;

/** Everything made from the same first file, oldest first. */
export async function family(db: Db, asset: Asset): Promise<Asset[]> {
  const mine = and(eq(assets.workspaceId, asset.workspaceId), isNull(assets.deletedAt));
  let root = asset;
  for (let i = 0; root.parentId && i < MOST_STEPS; i++) {
    const [above] = await db.select().from(assets).where(and(eq(assets.id, root.parentId), mine));
    if (!above) break;
    root = above;
  }
  const found = new Map([[root.id, root]]);
  let layer = [root.id];
  while (layer.length > 0 && found.size < MOST_VERSIONS) {
    const next: Asset[] = await db.select().from(assets).where(and(inArray(assets.parentId, layer), mine)).limit(MOST_VERSIONS);
    layer = next.filter((a) => !found.has(a.id)).map((a) => a.id);
    for (const a of next) found.set(a.id, a);
  }
  return [...found.values()].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
}
