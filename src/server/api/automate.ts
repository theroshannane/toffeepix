import { and, count, desc, eq, inArray, isNull, lt } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { AGENT_TOOL_IDS, BUILT_IN, findBuiltIn, MAX_MEMORY, type AgentTool } from "@/lib/agents";
import { inputsOf, MAX_FLOW_STEPS, nextTime, problemsIn, STEP_KINDS, type AgentRun, type Flow, type FlowRun, type Schedule, type Step, type StepKind, type Value } from "@/lib/workflow";
import { balance } from "../credits";
import { schema, type Db } from "../db/client";
import { AppError } from "../errors";
import { limit, track } from "../ops";
import { agentDef, toDef } from "../runs/agents";
import { filesOf } from "../runs/orders";
import { priceFlow } from "../runs/price";
import { change, committed, contentOf, MOST_BUDGET, startRun, Stopped, stopRun, type Run } from "../runs/store";
import { assertPostable } from "../safe-fetch";
import type { Session } from "../session";
import { body, Id, idParam, ok, Paging, query, type ApiEnv } from "./base";
import { listJobs, showAsset } from "./work";

const { agents, jobs, projects, runs, workflows } = schema;
const HOUR = 3600;
export const MOST_WORKFLOWS = 100;
export const MOST_AGENTS = 50;

const Setting = z.union([z.string().max(6000), z.number(), z.boolean(), z.array(z.string().max(60)).max(12)]);
export const StepShape = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,30}$/), name: z.string().trim().min(1, "Give every step a name").max(60), kind: z.enum(STEP_KINDS as [StepKind, ...StepKind[]]),
  set: z.record(z.string().max(30), Setting), when: z.object({ step: z.string().max(31), is: z.enum(["yes", "no"]) }).optional(), optional: z.boolean().optional(),
});
export const FlowShape = z.array(StepShape).max(MAX_FLOW_STEPS, `A workflow can have ${MAX_FLOW_STEPS} steps`).refine((s) => new Set(s.map((x) => x.id)).size === s.length, "Two steps share a name");
const ValueShape = z.object({ text: z.string().max(4000).optional(), files: z.array(Id).max(8).optional() });
const Budget = z.number().int().min(0).max(MOST_BUDGET);
const ZONES = new Set(Intl.supportedValuesOf("timeZone").concat("UTC", "Asia/Kolkata"));
const ScheduleShape = z.object({ every: z.enum(["day", "week", "month"]), at: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), weekday: z.number().int().min(1).max(7), day: z.number().int().min(1).max(28), zone: z.string().refine((z) => ZONES.has(z), "Unknown time zone"), inputs: z.record(z.string(), ValueShape), budget: Budget });

export const automate = new Hono<ApiEnv>();

type Flowed = typeof workflows.$inferSelect;
export const stepsOf = (row: Pick<Flowed, "content">): Step[] => (row.content as unknown as Flow).steps;

async function ownFlow(db: Db, workspaceId: string, id: string): Promise<Flowed> {
  const [row] = await db.select().from(workflows).where(and(eq(workflows.id, id), eq(workflows.workspaceId, workspaceId)));
  if (!row) throw new AppError("NOT_FOUND", "Workflow not found");
  return row;
}
const showFlow = (row: Flowed) => ({ id: row.id, name: row.name, description: row.description, steps: stepsOf(row), schedule: row.schedule as unknown as (Schedule & { budget: number }) | null, nextRunAt: row.nextRunAt, version: row.version, updatedAt: row.updatedAt });

/** Checks the answers to what a workflow asks for. */
export async function readInputs(db: Db, workspaceId: string, steps: readonly Step[], given: Record<string, Value>): Promise<Record<string, Value>> {
  const inputs: Record<string, Value> = {};
  for (const step of inputsOf(steps)) {
    const value = given[step.id];
    if (step.kind === "text-in") {
      const text = value?.text?.trim() || String(step.set.value ?? "").trim();
      if (!text) throw new AppError("INVALID", `Fill in "${step.name}".`);
      inputs[step.id] = { text };
      continue;
    }
    const files = await filesOf(db, workspaceId, value?.files ?? []);
    if (files.length === 0) throw new AppError("INVALID", `Choose a file for "${step.name}".`);
    if (files.some((f) => f.kind !== (step.set.kind ?? "image"))) throw new AppError("INVALID", `"${step.name}" takes another kind of file.`);
    inputs[step.id] = { files: files.map((f) => f.id) };
  }
  return inputs;
}

function assertReady(steps: readonly Step[]): void {
  if (steps.length === 0) throw new AppError("INVALID", "Add a step first.");
  const [first] = Object.entries(problemsIn(steps));
  if (first) throw new AppError("INVALID", `${steps.find((s) => s.id === first[0])?.name}: ${first[1]}`);
  for (const step of steps) if (step.kind === "send" && !String(step.set.address).includes("{{")) assertPostable(String(step.set.address));
}

/* ---------- Workflows ---------- */

automate.get("/workflows", async (c) => {
  const { db, who } = c.var;
  const rows = await db.select().from(workflows).where(eq(workflows.workspaceId, who.workspaceId)).orderBy(desc(workflows.updatedAt));
  const last = rows.length === 0 ? [] : await db.selectDistinctOn([runs.workflowId], { workflowId: runs.workflowId, id: runs.id, status: runs.status, createdAt: runs.createdAt }).from(runs).where(inArray(runs.workflowId, rows.map((r) => r.id))).orderBy(runs.workflowId, desc(runs.createdAt));
  return ok(c, rows.map((row) => ({ ...showFlow(row), last: last.find((r) => r.workflowId === row.id) ?? null })));
});

const FlowFields = z.object({ name: z.string().trim().min(1, "Give it a name").max(80), description: z.string().trim().max(400), steps: FlowShape });

automate.post("/workflows", async (c) => {
  const { db, who } = c.var;
  const want = await body(c, FlowFields.partial({ description: true }));
  const [have] = await db.select({ n: count() }).from(workflows).where(eq(workflows.workspaceId, who.workspaceId));
  if ((have?.n ?? 0) >= MOST_WORKFLOWS) throw new AppError("CONFLICT", `You can keep ${MOST_WORKFLOWS} workflows. Delete one first.`);
  const [row] = await db.insert(workflows).values({ workspaceId: who.workspaceId, userId: who.userId, name: want.name, description: want.description ?? "", content: { steps: want.steps } }).returning();
  await track(db, "workflow_created", who, { steps: want.steps.length });
  return ok(c, showFlow(row!), 201);
});

automate.get("/workflows/:id", async (c) => ok(c, showFlow(await ownFlow(c.var.db, c.var.who.workspaceId, idParam(c)))));

automate.patch("/workflows/:id", async (c) => {
  const { db, who } = c.var;
  const row = await ownFlow(db, who.workspaceId, idParam(c));
  const { steps, schedule, ...rest } = await body(c, FlowFields.partial().extend({ schedule: ScheduleShape.nullable().optional() }));
  const after = steps ?? stepsOf(row);
  if (schedule) { assertReady(after); await readInputs(db, who.workspaceId, after, schedule.inputs); }
  // A workflow that has been broken by an edit does not keep running by itself.
  const isBroken = steps !== undefined && Object.keys(problemsIn(steps)).length > 0;
  const times = schedule === undefined ? (isBroken ? { nextRunAt: null, schedule: null } : {}) : { schedule: schedule as unknown as Record<string, unknown> | null, nextRunAt: schedule ? nextTime(schedule, new Date()) : null };
  const [saved] = await db.update(workflows).set({ ...rest, ...(steps ? { content: { steps }, version: row.version + 1 } : {}), ...times, ...(schedule ? { userId: who.userId } : {}), updatedAt: new Date() }).where(eq(workflows.id, row.id)).returning();
  return ok(c, showFlow(saved!));
});

/** The editor saves as you go. */
automate.put("/workflows/:id", async (c) => {
  const { db, who } = c.var;
  const row = await ownFlow(db, who.workspaceId, idParam(c));
  const { content: { name, description, steps } } = await body(c, z.object({ content: FlowFields }));
  const isBroken = Object.keys(problemsIn(steps)).length > 0;
  await db.update(workflows).set({ name, description, content: { steps }, version: row.version + 1, updatedAt: new Date(), ...(isBroken ? { schedule: null, nextRunAt: null } : {}) }).where(eq(workflows.id, row.id));
  return ok(c, { saved: true });
});

automate.delete("/workflows/:id", async (c) => {
  const row = await ownFlow(c.var.db, c.var.who.workspaceId, idParam(c));
  await c.var.db.delete(workflows).where(eq(workflows.id, row.id));
  return ok(c, { deleted: true });
});

automate.post("/workflows/price", async (c) => {
  const { db, who } = c.var;
  const { steps } = await body(c, z.object({ steps: FlowShape }));
  return ok(c, { ...(await priceFlow(db, who.workspaceId, steps)), balance: await balance(db, who.workspaceId) });
});

const NewFlowRun = z.object({ inputs: z.record(z.string(), ValueShape).default({}), budget: Budget, projectId: Id.nullish() });

/** Starts a saved workflow. Also how other programs start one. */
export async function runWorkflow(db: Db, who: Session, id: string, want: z.infer<typeof NewFlowRun>, startedBy: Run["startedBy"]): Promise<Run> {
  const row = await ownFlow(db, who.workspaceId, id);
  const steps = stepsOf(row);
  assertReady(steps);
  if (want.projectId) await ownProject(db, who.workspaceId, want.projectId);
  const inputs = await readInputs(db, who.workspaceId, steps, want.inputs);
  return startRun(db, who, { title: row.name, workflowId: row.id, projectId: want.projectId, budget: want.budget, startedBy, content: { type: "flow", steps, inputs, states: {}, messages: [] } });
}

automate.post("/workflows/:id/run", async (c) => {
  const { db, who } = c.var;
  const run = await runWorkflow(db, who, idParam(c), await body(c, NewFlowRun), who.keyId ? "api" : "person");
  return ok(c, { id: run.id }, 201);
});

async function ownProject(db: Db, workspaceId: string, id: string): Promise<void> {
  const [found] = await db.select({ id: projects.id }).from(projects).where(and(eq(projects.id, id), eq(projects.workspaceId, workspaceId)));
  if (!found) throw new AppError("NOT_FOUND", "Project not found");
}

/* ---------- Agents ---------- */

const AgentFields = z.object({
  name: z.string().trim().min(1, "Give it a name").max(60), purpose: z.string().trim().max(200), instructions: z.string().trim().min(10, "Say how it should work").max(4000),
  tools: z.array(z.enum(AGENT_TOOL_IDS as [AgentTool, ...AgentTool[]])).max(AGENT_TOOL_IDS.length), budget: z.number().int().min(0).max(500), asks: z.enum(["always", "once", "never"]), memory: z.string().max(MAX_MEMORY),
});

automate.get("/agents", async (c) => {
  const rows = await c.var.db.select().from(agents).where(eq(agents.workspaceId, c.var.who.workspaceId)).orderBy(desc(agents.updatedAt));
  return ok(c, [...rows.map((row) => ({ ...toDef(row), mine: true, version: row.version })), ...BUILT_IN.map((a) => ({ ...a, mine: false, version: 1 }))]);
});

automate.post("/agents", async (c) => {
  const { db, who } = c.var;
  const want = await body(c, AgentFields.partial({ purpose: true, memory: true }));
  const [have] = await db.select({ n: count() }).from(agents).where(eq(agents.workspaceId, who.workspaceId));
  if ((have?.n ?? 0) >= MOST_AGENTS) throw new AppError("CONFLICT", `You can keep ${MOST_AGENTS} agents. Delete one first.`);
  const [row] = await db.insert(agents).values({ ...want, workspaceId: who.workspaceId, userId: who.userId }).returning();
  await track(db, "agent_created", who, { tools: want.tools.length });
  return ok(c, { ...toDef(row!), mine: true, version: 1 }, 201);
});

async function ownAgent(db: Db, workspaceId: string, id: string) {
  const [row] = await db.select().from(agents).where(and(eq(agents.id, id), eq(agents.workspaceId, workspaceId)));
  if (!row) throw new AppError("NOT_FOUND", "Agent not found");
  return row;
}

automate.patch("/agents/:id", async (c) => {
  const { db, who } = c.var;
  const row = await ownAgent(db, who.workspaceId, idParam(c));
  const [saved] = await db.update(agents).set({ ...(await body(c, AgentFields.partial())), version: row.version + 1, updatedAt: new Date() }).where(eq(agents.id, row.id)).returning();
  return ok(c, { ...toDef(saved!), mine: true, version: saved!.version });
});

automate.delete("/agents/:id", async (c) => {
  const row = await ownAgent(c.var.db, c.var.who.workspaceId, idParam(c));
  await c.var.db.delete(agents).where(eq(agents.id, row.id));
  return ok(c, { deleted: true });
});

const NewAgentRun = z.object({ task: z.string().trim().min(3, "Say what you want done").max(4000), files: z.array(Id).max(8).default([]), budget: Budget, projectId: Id.nullish() });

/** Gives an agent a task. */
export async function runAgent(db: Db, who: Session, agentId: string, want: z.infer<typeof NewAgentRun>, startedBy: Run["startedBy"]): Promise<Run> {
  const agent = await agentDef(db, who.workspaceId, agentId);
  if (want.projectId) await ownProject(db, who.workspaceId, want.projectId);
  const files = await filesOf(db, who.workspaceId, want.files);
  return startRun(db, who, { title: `${agent.name}: ${want.task}`, agentId: findBuiltIn(agent.id) ? null : agent.id, projectId: want.projectId, budget: want.budget, startedBy, content: { type: "agent", agent, task: want.task, files: files.map((f) => f.id), turns: [], agreed: false, answer: "", results: [] } });
}

automate.post("/agents/:id/run", async (c) => {
  const run = await runAgent(c.var.db, c.var.who, c.req.param("id"), await body(c, NewAgentRun), c.var.who.keyId ? "api" : "person");
  return ok(c, { id: run.id }, 201);
});

/* ---------- Runs ---------- */

async function ownRun(db: Db, workspaceId: string, id: string): Promise<Run> {
  const [row] = await db.select().from(runs).where(and(eq(runs.id, id), eq(runs.workspaceId, workspaceId)));
  if (!row) throw new AppError("NOT_FOUND", "Run not found");
  return row;
}

const card = (run: Run) => ({ id: run.id, title: run.title, type: contentOf(run).type, status: run.status, startedBy: run.startedBy, workflowId: run.workflowId, agentId: run.agentId, parentId: run.parentId, projectId: run.projectId, budget: run.budget, note: run.status === "running" ? "" : run.note, createdAt: run.createdAt, finishedAt: run.finishedAt });

automate.get("/runs", async (c) => {
  const { db, who } = c.var;
  const q = query(c, z.object({ ...Paging, workflowId: Id.optional(), status: z.enum(["running", "waiting", "done", "failed", "stopped"]).optional() }));
  const rows = await db.select().from(runs).where(and(eq(runs.workspaceId, who.workspaceId), isNull(runs.parentId), q.workflowId ? eq(runs.workflowId, q.workflowId) : undefined, q.status ? eq(runs.status, q.status) : undefined, q.before ? lt(runs.createdAt, new Date(q.before)) : undefined)).orderBy(desc(runs.createdAt)).limit(q.limit);
  return ok(c, rows.map(card));
});

/** The files a run holds, so the page can show them. */
function filesIn(run: Run): string[] {
  const content = contentOf(run);
  if (content.type === "agent") return [...content.files, ...content.turns.flatMap((t) => [...t.files, ...(t.ask?.files ?? [])]), ...content.results];
  return [...Object.values(content.inputs).flatMap((v) => v.files ?? []), ...Object.values(content.states).flatMap((s) => [...(s.value?.files ?? []), ...(s.ask?.files ?? [])])];
}

/** A run as the person sees it: what it did, without the model's private settings. */
export async function showRun(db: Db, run: Run, workspaceId: string) {
  const files = await filesOf(db, workspaceId, filesIn(run));
  const children = await db.select().from(runs).where(eq(runs.parentId, run.id));
  return { ...card(run), spent: await committed(db, run.id), balance: await balance(db, workspaceId), content: contentOf(run), files: files.map(showAsset), jobs: await listJobs(db, eq(jobs.runId, run.id), 60), children: children.map(card) };
}

automate.get("/runs/:id", async (c) => ok(c, await showRun(c.var.db, await ownRun(c.var.db, c.var.who.workspaceId, idParam(c)), c.var.who.workspaceId)));

const Answer = z.object({ step: z.string().max(31).optional(), yes: z.boolean(), text: z.string().trim().max(2000).default("") });
type Answer = z.infer<typeof Answer>;
const gone = () => new AppError("CONFLICT", "That question has already been answered.");

function answerFlow(content: FlowRun, run: Run, spent: number, { step: id, yes, text }: Answer) {
  const step = content.steps.find((s) => s.id === id);
  const state = step ? content.states[step.id] : undefined;
  if (!step || state?.status !== "asking") throw gone();
  const at = new Date();
  if (state.ask?.why === "money") {
    if (!yes) return { status: "stopped" as const, note: `You said no to spending at "${step.name}".`, finishedAt: at, content };
    // Saying yes to the price allows exactly that much more.
    const budget = Math.max(run.budget, Math.min(MOST_BUDGET, spent + (state.ask.credits ?? 0)));
    return { status: "running" as const, budget, nextAt: at, content: { ...content, states: { ...content.states, [step.id]: { status: "running" as const, tries: state.tries, at: state.at } } } };
  }
  return { status: "running" as const, nextAt: at, content: { ...content, states: { ...content.states, [step.id]: { ...state, status: "done" as const, value: { choice: yes ? "yes" as const : "no" as const, text, files: state.ask?.files }, endedAt: at.toISOString() } } } };
}

function answerAgent(content: AgentRun, run: Run, spent: number, { yes, text }: Answer) {
  const last = content.turns.at(-1);
  if (last?.status !== "asking") throw gone();
  const nextAt = new Date();
  const put = (turn: Partial<typeof last>, extra: Partial<AgentRun> = {}) => ({ ...content, ...extra, turns: [...content.turns.slice(0, -1), { ...last, ...turn }] });
  if (last.ask?.why === "money") {
    if (!yes) return { status: "running" as const, nextAt, content: put({ status: "refused", text: text || "No." }) };
    const budget = Math.max(run.budget, Math.min(MOST_BUDGET, spent + (last.ask.credits ?? 0)));
    return { status: "running" as const, budget, nextAt, content: put({ status: "running", input: { ...last.input, approved: true } }, { agreed: true }) };
  }
  if (!text) throw new AppError("INVALID", "Write an answer first.");
  return { status: "running" as const, nextAt, content: put({ status: "done", text: `The person answered: ${text}` }) };
}

automate.post("/runs/:id/answer", async (c) => {
  const { db, who } = c.var;
  const run = await ownRun(db, who.workspaceId, idParam(c));
  const answer = await body(c, Answer);
  const spent = await committed(db, run.id);
  try {
    const saved = await change<FlowRun | AgentRun>(db, run.id, (content, now) => (content.type === "flow" ? answerFlow(content, now, spent, answer) : answerAgent(content, now, spent, answer)));
    if (saved.status === "stopped") await stopRun(db, saved, saved.note);
  } catch (error) {
    if (error instanceof Stopped) throw gone();
    throw error;
  }
  return ok(c, card(await ownRun(db, who.workspaceId, run.id)));
});

automate.post("/runs/:id/stop", async (c) => {
  const { db, who } = c.var;
  const run = await ownRun(db, who.workspaceId, idParam(c));
  await stopRun(db, run, "You stopped it");
  return ok(c, card(await ownRun(db, who.workspaceId, run.id)));
});

/** Picks a run up again from what went wrong. What worked is kept and not paid for twice. */
automate.post("/runs/:id/retry", async (c) => {
  const { db, who } = c.var;
  const run = await ownRun(db, who.workspaceId, idParam(c));
  await limit(db, `retry:${who.workspaceId}`, 30, HOUR);
  try {
    await change<FlowRun | AgentRun>(db, run.id, (content) => {
      if (content.type === "agent") return { status: "running", note: "", finishedAt: null, nextAt: new Date(), content: { ...content, turns: content.turns.filter((t) => t.status !== "failed") } };
      const states = Object.fromEntries(Object.entries(content.states).flatMap(([id, s]) => (s.status === "failed" ? [[id, { status: "running" as const, tries: (s.tries ?? 0) + 1, at: new Date().toISOString() }]] : s.status === "skipped" ? [] : [[id, s]])));
      return { status: "running", note: "", finishedAt: null, nextAt: new Date(), content: { ...content, states } };
    }, ["failed"]);
  } catch (error) {
    if (error instanceof Stopped) throw new AppError("CONFLICT", "Only a run that went wrong can be tried again.");
    throw error;
  }
  return ok(c, card(await ownRun(db, who.workspaceId, run.id)));
});
