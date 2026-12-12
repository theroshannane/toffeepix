import { and, eq, inArray, isNull } from "drizzle-orm";
import type { Aspect, AudioUse, Quality } from "@/lib/models";
import { fill, listOf, type FileKind, type FlowRun, type Step, type StepState, type Value } from "@/lib/workflow";
import { findBuiltIn } from "@/lib/agents";
import { schema, type Db } from "../db/client";
import { AppError } from "../errors";
import type { Actor } from "../jobs";
import { improvePrompt } from "../planner";
import { checkQuality } from "../review";
import { safePost } from "../safe-fetch";
import { readSite } from "../site-reader";
import { signedAssetUrl } from "../storage";
import { agentDef } from "./agents";
import { editOrder, filesOf, isBlocked, joinOrder, pictureOrder, placeOrder, soundOrder, videoOrder, type Order } from "./orders";
import { committed, startRun, type Run } from "./store";
import { information, writeText } from "./words";

const { assets, projects } = schema;
const LINK_SECONDS = 24 * 3600;
const SEND_TIMEOUT_MS = 20_000;

export interface Ctx { db: Db; run: Run; who: Actor; flow: FlowRun; values: Record<string, Value> }
/** What came of trying a step. "later" means try again in a while. */
export type Outcome = Omit<StepState, "at"> | "later";

const done = (value: Value): Outcome => ({ status: "done", value });
const text = (step: Step, key: string): string => String(step.set[key] ?? "");

function worker(ctx: Ctx, step: Step) {
  const words = (key: string) => fill(text(step, key), ctx.values).trim();
  const ids = (key: string) => [...new Set(listOf(step.set[key]).flatMap((id) => ctx.values[id]?.files ?? []))];
  const quality = (text(step, "quality") || "standard") as Quality;
  const aspect = (text(step, "aspect") || "1:1") as Aspect;

  /** Words for the writing model: pages read from the web are marked as not to be obeyed. */
  const ask = (key: string) => fill(text(step, key), Object.fromEntries(Object.entries(ctx.values).map(([id, v]) => [id, v.text && ctx.flow.steps.some((s) => s.id === id && s.kind === "site") ? { ...v, text: information(v.text) } : v])));

  async function order(made: Order): Promise<Outcome> {
    const tries = ctx.flow.states[step.id]?.tries ?? 0;
    const job = await placeOrder(ctx.db, ctx.who, ctx.run, `${step.id}:${tries}`, made);
    if (!isBlocked(job)) return { status: "running", jobIds: [job.id], tries };
    if (job.why === "busy") return "later";
    return { status: "asking", tries, ask: { why: "money", text: job.text, credits: job.price } };
  }
  return { words, ids, quality, aspect, ask, order };
}

const LACKS_BIG = /[^0-9.-]+/g;
function judge(test: string, value: string, other: string): boolean {
  const [a, b] = [value.toLowerCase(), other.toLowerCase()];
  if (test === "empty") return value.trim() === "";
  if (test === "lacks") return !a.includes(b);
  if (test === "more" || test === "less") { const [x, y] = [a, b].map((t) => Number.parseFloat(t.replace(LACKS_BIG, " ").trim())) as [number, number]; return test === "more" ? x > y : x < y; }
  return a.includes(b);
}

type Perform = (ctx: Ctx, step: Step) => Promise<Outcome>;
const PERFORM: Record<Step["kind"], Perform> = {
  "text-in": async (ctx, step) => done({ text: ctx.flow.inputs[step.id]?.text || text(step, "value") }),
  "file-in": async (ctx, step) => done({ files: (await filesOf(ctx.db, ctx.run.workspaceId, ctx.flow.inputs[step.id]?.files ?? [])).map((f) => f.id) }),
  site: async (ctx, step) => {
    const seen = await readSite(worker(ctx, step).words("address"));
    if (!seen) throw new AppError("INVALID", "That page has no words we can read.");
    return done({ text: seen });
  },
  write: async (ctx, step) => { const w = worker(ctx, step); return done({ text: await writeText(w.ask("ask"), await filesOf(ctx.db, ctx.run.workspaceId, w.ids("pictures"))) }); },
  improve: async (ctx, step) => done({ text: await improvePrompt(worker(ctx, step).words("prompt").slice(0, 3000), text(step, "for") === "video" ? "video" : "image") }),
  picture: async (ctx, step) => { const w = worker(ctx, step); return w.order(await pictureOrder(ctx.db, ctx.run.workspaceId, { prompt: w.words("prompt"), files: w.ids("pictures"), aspect: w.aspect, quality: w.quality, lookId: text(step, "look") || undefined })); },
  video: async (ctx, step) => { const w = worker(ctx, step); return w.order(await videoOrder(ctx.db, ctx.run.workspaceId, { prompt: w.words("prompt"), files: w.ids("picture"), aspect: w.aspect, quality: w.quality, seconds: Number(step.set.seconds ?? 5) })); },
  sound: async (ctx, step) => { const w = worker(ctx, step); return w.order(soundOrder({ use: (text(step, "use") || "voice") as AudioUse, text: w.words("text"), voice: text(step, "voice") || "Sulafat", seconds: Number(step.set.seconds ?? 20) })); },
  edit: async (ctx, step) => {
    const w = worker(ctx, step);
    const [assetId] = w.ids("file");
    if (!assetId) throw new AppError("INVALID", "There is no file to edit.");
    return w.order(await editOrder(ctx.db, ctx.run.workspaceId, { tool: text(step, "tool"), assetId, words: w.words("words"), quality: w.quality }));
  },
  join: async (ctx, step) => { const w = worker(ctx, step); return w.order(await joinOrder(ctx.db, ctx.run.workspaceId, { files: w.ids("clips"), voice: w.ids("voice"), music: w.ids("music"), aspect: w.aspect, keepSound: step.set.keep === true, title: ctx.run.title })); },
  agent: async (ctx, step) => {
    const w = worker(ctx, step);
    const agent = findBuiltIn(text(step, "agent")) ?? (await agentDef(ctx.db, ctx.run.workspaceId, text(step, "agent")));
    const budget = Math.min(agent.budget, Math.max(0, ctx.run.budget - (await committed(ctx.db, ctx.run.id))));
    const task = w.words("task");
    if (task.length < 3) throw new AppError("INVALID", "There is no task for the agent.");
    const child = await startRun(ctx.db, ctx.who, { title: `${agent.name}: ${task}`, budget, agentId: findBuiltIn(agent.id) ? null : agent.id, parentId: ctx.run.id, projectId: ctx.run.projectId, startedBy: "run", content: { type: "agent", agent, task, files: w.ids("pictures"), turns: [], agreed: false, answer: "", results: [] } });
    return { status: "running", child: child.id };
  },
  check: async (ctx, step) => {
    const [file] = await filesOf(ctx.db, ctx.run.workspaceId, worker(ctx, step).ids("file"));
    if (!file) throw new AppError("INVALID", "There is no file to check.");
    const review = await checkQuality(ctx.db, file, null);
    const score = review.marks.length === 0 ? 0 : Math.round((review.marks.reduce((sum, m) => sum + m.score, 0) / review.marks.length) * 10) / 10;
    return done({ choice: score >= Number(step.set.least ?? 3) ? "yes" : "no", score, files: [file.id], text: `Scored ${score} out of 5. ${review.marks.map((m) => m.note).join(" ")}`.slice(0, 1500) });
  },
  if: async (ctx, step) => { const w = worker(ctx, step); return done({ choice: judge(text(step, "test"), w.words("value"), w.words("other")) ? "yes" : "no" }); },
  approve: async (ctx, step) => { const w = worker(ctx, step); return { status: "asking", ask: { why: "approve", text: w.words("note") || "Carry on?", files: w.ids("files") } }; },
  save: async (ctx, step) => {
    const ids = worker(ctx, step).ids("files");
    const projectId = text(step, "project") || ctx.run.projectId;
    const [project] = projectId ? await ctx.db.select({ id: projects.id }).from(projects).where(and(eq(projects.id, projectId), eq(projects.workspaceId, ctx.run.workspaceId))) : [];
    const set = { ...(project ? { projectId: project.id } : {}), ...(step.set.approve === true ? { approvedAt: new Date() } : {}) };
    if (ids.length > 0 && Object.keys(set).length > 0) await ctx.db.update(assets).set(set).where(and(inArray(assets.id, ids), eq(assets.workspaceId, ctx.run.workspaceId), isNull(assets.deletedAt)));
    return done({ files: ids });
  },
  send: async (ctx, step) => {
    const w = worker(ctx, step);
    const files = await filesOf(ctx.db, ctx.run.workspaceId, w.ids("files"));
    const parcel = { run: ctx.run.id, step: step.id, workflow: ctx.run.title, words: w.words("note"), files: files.map((f) => ({ id: f.id, kind: f.kind, title: f.title, type: f.mime, url: signedAssetUrl(f.id, LINK_SECONDS) })) };
    const answer = await safePost(w.words("address"), JSON.stringify(parcel), { timeoutMs: SEND_TIMEOUT_MS });
    if (answer.status >= 400) throw new AppError(answer.status >= 500 ? "UPSTREAM" : "INVALID", `The other app answered with error ${answer.status}.`);
    return done({ text: answer.text.slice(0, 4000) });
  },
  notify: async (ctx, step) => done({ text: worker(ctx, step).words("message").slice(0, 1000) }),
};

export const perform = (ctx: Ctx, step: Step): Promise<Outcome> => PERFORM[step.kind](ctx, step);

/** Whether a file that a step needs was never made, because its step was skipped or went wrong. */
export function lacksFiles(step: Step, needed: readonly { key: string; kinds: FileKind[] }[], values: Record<string, Value>): boolean {
  return needed.some((f) => { const from = listOf(step.set[f.key]); return from.length > 0 && from.every((id) => (values[id]?.files ?? []).length === 0); });
}
