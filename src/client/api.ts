import type { DesignSet, Page, Style } from "@/lib/design";
import type { FilmContent, FilmPrices } from "@/lib/film";
import type { Aspect, AudioUse, Kind, Quality } from "@/lib/models";
import type { PlanId } from "@/lib/plans";
import type { Review } from "@/lib/review";
import type { Thing, World } from "@/lib/world";
import type { AgentDef, RunContent, Schedule, Step } from "@/lib/workflow";

export class ApiError extends Error {
  constructor(message: string, readonly code: string, readonly detail?: Record<string, unknown>) { super(message); }
}

interface Options { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; json?: unknown; form?: FormData }

export async function api<T>(path: string, { method, json, form }: Options = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, {
      method: method ?? (json !== undefined || form ? "POST" : "GET"), body: form ?? (json !== undefined ? JSON.stringify(json) : undefined),
      headers: json !== undefined ? { "Content-Type": "application/json" } : undefined,
    });
  } catch {
    throw new ApiError("You seem to be offline. Check your connection and try again.", "OFFLINE");
  }
  const reply = (await res.json().catch(() => null)) as { success: true; data: T } | { success: false; code: string; error: string; detail?: Record<string, unknown> } | null;
  if (reply?.success) return reply.data;
  if (reply?.code === "UNAUTHENTICATED") {
    // A visitor: the studio opens a sign-up box over the page, so nothing they set up is lost.
    const isHandled = !window.dispatchEvent(new CustomEvent("uci:join", { cancelable: true }));
    if (!isHandled) window.location.assign(`/sign-in?next=${encodeURIComponent(window.location.pathname)}`);
    throw new ApiError("", "JOIN");
  }
  throw new ApiError(reply?.error ?? "Something went wrong on our side. Try again.", reply?.code ?? "INTERNAL", reply?.detail);
}

export const problem = (error: unknown): string => (error instanceof Error ? error.message : "Something went wrong. Try again.");

export const fileUrl = (id: string, width?: 320 | 640 | 1200): string => `/api/v1/assets/${id}/file${width ? `?w=${width}` : ""}`;

/* ---------- What the API sends ---------- */

export interface Me {
  user: { id: string; name: string; email: string };
  isAdmin: boolean;
  /** A visitor without an account. */
  guest: boolean;
  balance: number;
  workspace: { name: string; plan: PlanId; planName: string; planEndsAt: string | null };
  storage: { usedMb: number; totalMb: number };
  connected: { images: boolean; text: boolean; payments: boolean; sample: boolean };
}
export interface Asset {
  id: string; kind: Kind; title: string; source: "generated" | "upload" | "helper"; mime: string; width: number | null; height: number | null; durationMs: number | null; bytes: number;
  hasPoster: boolean; projectId: string | null; jobId: string | null; approved: boolean; createdAt: string;
  use: AudioUse | null; peaks: number[] | null; voice: string | null; madeBy: string | null; triangles: number | null; parentId: string | null; review: Review | null;
  /** Set on a fresh upload that looks like one already in the library. */
  copyOf?: { id: string; title: string } | null;
}
export type JobStatus = "queued" | "processing" | "completed" | "failed" | "cancelled";
export interface Job {
  id: string; kind: Kind; status: JobStatus; model: string; modelId: string; prompt: string; aspect: Aspect; durationSec: number; references: string[]; projectId: string | null; planId: string | null;
  characterIds: string[]; sound: { use: AudioUse; voices: string[]; style: string; loop: boolean } | null; part: string | null; pageId: string | null; filmId: string | null; tool: string | null; parentId: string | null; designId: string | null; runId: string | null;
  creditsReserved: number; creditsCharged: number; error: string | null; started: boolean; createdAt: string; finishedAt: string | null; asset: Asset | null;
}
export interface JobDetail extends Job { events: { step: string; detail: string | null; at: string }[] }
export interface ProjectCard { id: string; name: string; brief: string; updatedAt: string; archived: boolean; count: number; covers: { id: string; kind: Kind }[] }
export interface Project { id: string; name: string; brief: string; client: string; archived: boolean; createdAt: string; updatedAt: string }
export interface ModelStatus { id: string; available: boolean; successRate: number | null }
export interface Estimate { modelId?: string; model: string | null; credits: number; total: number; durationSec: number; reason: string; balance: number; enough: boolean; others: { modelId: string; model: string; credits: number }[] }
export interface EditPrice { model: string; credits: number; balance: number; enough: boolean; durationSec: number }
export interface Look { id: string; name: string; words: string; colors: string[]; references: string[] }
export interface Product { id: string; name: string; facts: string; references: string[]; updatedAt: string }
export interface ProductDetail extends Product { jobs: Job[] }
export interface DesignCard { id: string; title: string; updatedAt: string; count: number; first: Page | null; style: Style; picture: string | null }
export interface DesignDetail { id: string; title: string; projectId: string | null; content: DesignSet; jobs: Job[]; balance: number }
export interface WorldCard { id: string; title: string; updatedAt: string; about: string; hour: number; ground: World["ground"]; things: Pick<Thing, "shape" | "at" | "turn" | "size" | "color">[] }
export interface WorldDetail { id: string; title: string; projectId: string | null; content: World; versions: { id: string; label: string; createdAt: string }[]; jobs: Job[] }
export interface Workflow { id: string; name: string; description: string; steps: Step[]; schedule: (Schedule & { budget: number }) | null; nextRunAt: string | null; version: number; updatedAt: string; last?: { id: string; status: RunStatus; createdAt: string } | null }
export interface FlowPrice { steps: Record<string, { credits: number; note: string }>; total: number; suggested: number; balance: number }
export interface Agent extends AgentDef { mine: boolean; version: number }
export type RunStatus = "running" | "waiting" | "done" | "failed" | "stopped";
export interface RunCard { id: string; title: string; type: "flow" | "agent"; status: RunStatus; startedBy: "person" | "schedule" | "api" | "run"; workflowId: string | null; agentId: string | null; parentId: string | null; projectId: string | null; budget: number; note: string; createdAt: string; finishedAt: string | null }
export interface RunDetail extends RunCard { spent: number; balance: number; content: RunContent; files: Asset[]; jobs: Job[]; children: RunCard[] }
export interface Character { id: string; name: string; identity: "invented" | "me" | "agreed"; consentAt: string | null; appearance: string; clothing: string; manner: string; voice: string; references: string[]; updatedAt: string }
export interface CharacterDetail extends Character { jobs: Job[] }
export interface FilmCard { id: string; title: string; logline: string; style: string; shots: number; updatedAt: string; covers: string[] }
export interface Film { id: string; title: string; sample: boolean; projectId: string | null; content: FilmContent; voices: Record<string, string>; prices: FilmPrices; balance: number; jobs: Job[]; isCurrent: boolean }
export interface SoundEstimate { model: string | null; credits: number; balance: number; enough: boolean; durationSec: number; rights: string }
export interface PlanStep { id: string; title: string; kind: "image" | "video"; prompt: string; aspect: Aspect; durationSec: number; why: string; quality: Quality; include: boolean }
export interface Campaign { positioning: string; audiences: { name: string; insight: string }[]; concepts: { name: string; hook: string; headline: string; body: string; cta: string }[]; script: string; factsUsed: string[] }
export interface Plan {
  id: string; kind: "copilot" | "campaign"; request: string; status: "draft" | "approved"; sample: boolean; projectId: string | null; createdAt: string; balance: number; jobs: Job[];
  content: { title: string; summary: string; objective: string; audience: string; style: string; questions: string[]; steps: PlanStep[]; campaign?: Campaign; notes?: string[] };
  quote: { steps: { id: string; model: string | null; credits: number; durationSec: number; note: string }[]; total: number; canRun: boolean };
}
export interface PlanCard { id: string; kind: "copilot" | "campaign"; status: "draft" | "approved"; title: string; pieces: number; createdAt: string }
export interface Brand { id: string; name: string; website: string; description: string; tone: string; audience: string; visualStyle: string; colors: string[]; fonts: string; logoId: string | null; rules: string }
export interface Billing {
  balance: number; isConnected: boolean; lots: { kind: string; remaining: number; amount: number; expiresAt: string | null }[];
  history: { id: string; type: string; amount: number; note: string; jobId: string | null; at: string }[]; payments: { id: string; sku: string; amountMinor: number; currency: string; status: string; paidAt: string | null }[];
}
export interface Usage { daily: { day: string; credits: number; made: number; failed: number }[]; models: { modelId: string; name: string; credits: number; made: number; failed: number }[]; approved: number }

export type Role = "owner" | "admin" | "member" | "viewer";
export interface Team {
  workspace: { id: string; name: string; isPersonal: boolean }; role: Role; me: string;
  members: { userId: string; name: string; email: string; role: Role; joinedAt: string }[];
  invites: { id: string; role: Role; expiresAt: string; createdAt: string }[];
  spaces: { id: string; name: string; role: Role; isPersonal: boolean; isCurrent: boolean }[];
}
export type Verdict = "yes" | "change" | "comment";
export interface ShareAnswer { id: string; assetId: string; who: string; verdict: Verdict; text: string; createdAt: string }
export interface ShareLink { id: string; note: string; assetIds: string[]; mayDownload: boolean; expiresAt: string; closed: boolean; createdAt: string; answers: ShareAnswer[] }
export type TemplateKind = "workflow" | "agent" | "look";
export interface TemplateCard { id: string; kind: TemplateKind; title: string; about: string; author: string; uses: number; stars: number | null; reviews: number; status: "waiting" | "live" | "refused"; mine: boolean; createdAt: string; content: Record<string, unknown>; reports?: number }
export interface TemplateDetail extends TemplateCard { said: { stars: number; text: string; by: string; mine: boolean; at: string }[] }
export interface Memory {
  prefs: { quality?: "economy" | "standard" | "premium"; aspect?: string; language?: string; lookId?: string };
  agents: { id: string; name: string; memory: string }[]; projects: { id: string; name: string; brief: string; client: string }[];
  counts: { brands: number; characters: number; looks: number; products: number; films: number; worlds: number };
}
export interface DevKey { id: string; name: string; hint: string; test: boolean; readOnly: boolean; lastUsedAt: string | null; revokedAt: string | null; createdAt: string; by: string; mine: boolean }
export interface DevUsage { daily: { day: string; ok: number; bad: number }[]; latest: { id: string; method: string; path: string; status: number; tookMs: number; at: string; key: string | null }[] }
export interface DevHook { id: string; url: string; events: string[]; active: boolean; createdAt: string; sent: number; failed: number; waiting: number }
