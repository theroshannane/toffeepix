import { eq } from "drizzle-orm";
import { STEPS, waitsFor, type AgentRun, type FlowRun, type Step, type StepState, type Value } from "@/lib/workflow";
import { schema, type Db } from "../db/client";
import { AppError } from "../errors";
import { jobsDone } from "./orders";
import { actorFor, change, contentOf, saveStep, type Run } from "./store";
import { lacksFiles, perform, type Ctx, type Outcome } from "./steps";

const SOON_MS = 3_000;
const LATER_MS = 15_000;
const RETRY_MS = 20_000;
const MOST_TRIES = 3;

const isOver = (s: StepState | undefined): boolean => s !== undefined && (s.status === "done" || s.status === "skipped" || s.status === "failed");
const stamp = (): string => new Date().toISOString();

/** What each finished step hands on. */
export const valuesOf = (states: FlowRun["states"]): Record<string, Value> => Object.fromEntries(Object.entries(states).flatMap(([id, s]) => (s.status === "done" && s.value ? [[id, s.value] as const] : [])));

/** Whether a step may start, has to wait, or is not needed. */
export function decide(step: Step, flow: Pick<FlowRun, "steps" | "states">): "go" | "wait" | "skip" {
  const { steps, states } = flow;
  const before = waitsFor(step, steps);
  if (before.some((id) => !isOver(states[id]))) return "wait";
  if (before.some((id) => states[id]!.status === "failed" && !steps.find((s) => s.id === id)?.optional)) return "wait";
  const refused = before.filter((id) => steps.find((s) => s.id === id)?.kind === "approve" && states[id]?.value?.choice === "no");
  if (refused.some((id) => !(step.when?.step === id && step.when.is === "no"))) return "skip";
  if (step.when && states[step.when.step]?.value?.choice !== step.when.is) return "skip";
  const needed = STEPS[step.kind].fields.flatMap((f) => (f.type === "from" && f.needed ? [{ key: f.key, kinds: f.kinds }] : []));
  return lacksFiles(step, needed, valuesOf(states)) ? "skip" : "go";
}

/** Looks in on a step that is waiting for something to be made. Null while it still is. */
async function follow(db: Db, state: StepState): Promise<Outcome | null> {
  if (state.jobIds?.length) {
    const made = await jobsDone(db, state.jobIds);
    if (made.state === "going") return null;
    return made.state === "done" ? { ...state, status: "done", value: { files: made.files } } : { ...state, status: "failed", error: made.error };
  }
  const [child] = await db.select().from(schema.runs).where(eq(schema.runs.id, state.child!));
  if (!child) return { ...state, status: "failed", error: "The agent's run was deleted." };
  if (child.status === "running" || child.status === "waiting") return null;
  if (child.status !== "done") return { ...state, status: "failed", error: child.note || "The agent did not finish." };
  const { answer, results } = contentOf(child) as AgentRun;
  return { ...state, status: "done", value: { text: answer, files: results } };
}

/** Moves a workflow as far as it can go right now. */
export async function advanceFlow(db: Db, run: Run): Promise<void> {
  const flow = contentOf(run) as FlowRun;
  const who = await actorFor(db, run);
  let states = flow.states;
  let pause = SOON_MS;
  const put = async (id: string, state: Omit<StepState, "at">): Promise<void> => {
    const full: StepState = { ...state, at: states[id]?.at ?? stamp(), ...(isOver(state as StepState) ? { endedAt: stamp() } : {}) };
    states = { ...states, [id]: full };
    await saveStep(db, run.id, id, full);
  };
  const hasFailed = () => flow.steps.some((s) => states[s.id]?.status === "failed" && !s.optional);

  for (const step of flow.steps) {
    const now = states[step.id];
    if (isOver(now) || now?.status === "asking") continue;
    const isOut = now?.status === "running" && (now.jobIds?.length || now.child);
    if (isOut) { const news = await follow(db, now); if (news && news !== "later") await put(step.id, news); continue; }
    if (hasFailed()) continue;
    const verdict = decide(step, { steps: flow.steps, states });
    if (verdict === "wait") continue;
    if (verdict === "skip") { await put(step.id, { status: "skipped" }); continue; }
    const tries = now?.tries ?? 0;
    await put(step.id, { status: "running", tries });
    const ctx: Ctx = { db, run, who, flow: { ...flow, states }, values: valuesOf(states) };
    try {
      const came = await perform(ctx, step);
      if (came === "later") { pause = LATER_MS; await drop(db, run.id, step.id); states = without(states, step.id); continue; }
      await put(step.id, came);
      if (came.status === "done" && step.kind === "notify") await change<FlowRun>(db, run.id, (c) => ({ content: { ...c, messages: [...c.messages, { at: stamp(), text: came.value?.text ?? "" }] } }));
    } catch (error) {
      const isBusy = error instanceof AppError && (error.code === "UPSTREAM" || error.code === "RATE_LIMITED") && tries + 1 < MOST_TRIES;
      if (isBusy) { pause = RETRY_MS; await put(step.id, { status: "running", tries: tries + 1 }); continue; }
      if (!(error instanceof AppError)) { if (error instanceof Error && error.constructor.name === "Stopped") throw error; console.error("step failed", run.id, step.id, error); }
      await put(step.id, { status: "failed", tries, error: error instanceof AppError ? error.message : "Something went wrong on our side." });
    }
  }
  await conclude(db, run, flow, pause);
}

const without = (states: FlowRun["states"], id: string): FlowRun["states"] => Object.fromEntries(Object.entries(states).filter(([key]) => key !== id));
const drop = (db: Db, runId: string, stepId: string): Promise<Run> => saveStep(db, runId, stepId, null);

/** Works out whether the run is over, waiting for a person, or carries on. */
async function conclude(db: Db, run: Run, flow: FlowRun, pause: number): Promise<void> {
  await change<FlowRun>(db, run.id, (now) => {
    const at = (s: Step) => now.states[s.id];
    const failed = flow.steps.find((s) => at(s)?.status === "failed" && !s.optional);
    const isBusy = flow.steps.some((s) => at(s)?.status === "running");
    const asking = flow.steps.filter((s) => at(s)?.status === "asking");
    if (failed && !isBusy) return { status: "failed", note: `${failed.name}: ${at(failed)!.error ?? "it did not work"}`, finishedAt: new Date(), lockedUntil: null };
    if (flow.steps.every((s) => isOver(at(s)))) {
      const refused = flow.steps.find((s) => s.kind === "approve" && at(s)?.value?.choice === "no");
      return { status: "done", note: refused ? `You said no at "${refused.name}".` : (now.messages.at(-1)?.text ?? ""), finishedAt: new Date(), lockedUntil: null };
    }
    const canGo = flow.steps.some((s) => !at(s) && decide(s, { steps: flow.steps, states: now.states }) !== "wait");
    if (asking.length > 0 && !isBusy && !canGo) return { status: "waiting", note: at(asking[0]!)!.ask?.text ?? "", lockedUntil: null };
    return { status: "running", nextAt: new Date(Date.now() + pause), lockedUntil: null };
  });
}
