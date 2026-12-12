import { randomUUID } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { schema } from "../db/client";
import { AppError } from "../errors";
import { signedAssetUrl } from "../storage";
import type { ApiEnv } from "./base";

/**
 * Lets an AI assistant (Claude, ChatGPT, Cursor and others that speak MCP) use
 * the studio with a developer key. Every tool goes through the same routes,
 * checks, limits and credit holds as the app itself.
 */
const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const MOST_BUDGET = 500;

type Call = (path: string, init?: { method?: string; json?: unknown }) => Promise<unknown>;
interface Tool { name: string; title: string; description: string; input: z.ZodObject; readOnly: boolean; run: (args: Record<string, unknown>, call: Call, ctx: { db: ApiEnv["Variables"]["db"]; workspaceId: string }) => Promise<unknown> }

const Quality = z.enum(["economy", "standard", "premium"]).default("standard").describe("economy is cheapest, premium is best");
const Aspect = z.enum(["1:1", "4:5", "9:16", "16:9", "4:3"]).default("1:1");
const Budget = z.number().int().min(0).max(MOST_BUDGET).describe("The most credits this may spend. It stops and asks before going over.");
const id = (what: string) => z.string().uuid().describe(`The ${what}'s id`);
const q = (params: Record<string, unknown>) => { const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)])).toString(); return s ? `?${s}` : ""; };

const TOOLS: Tool[] = [
  { name: "account", title: "Account", description: "Who the key belongs to, the workspace, its credit balance and whether models are connected.", readOnly: true, input: z.object({}), run: (_, call) => call("/me") },
  { name: "list_projects", title: "List projects", description: "Projects in the workspace, newest first.", readOnly: true, input: z.object({}), run: (_, call) => call("/projects") },
  {
    name: "search_files", title: "Search files", description: "Finds pictures, videos, sounds and 3D files in the library, by words or by kind.", readOnly: true,
    input: z.object({ words: z.string().max(200).optional(), kind: z.enum(["image", "video", "audio", "model"]).optional(), projectId: id("project").optional(), limit: z.number().int().min(1).max(50).default(20) }),
    run: (a, call) => call(`/assets${q({ q: a.words, kind: a.kind, projectId: a.projectId, limit: a.limit })}`),
  },
  {
    name: "get_file_link", title: "Get a file link", description: "A link to open or download one file. It works for one hour.", readOnly: true, input: z.object({ fileId: id("file") }),
    run: async (a, _call, { db, workspaceId }) => {
      const [asset] = await db.select({ id: schema.assets.id, title: schema.assets.title, kind: schema.assets.kind, mime: schema.assets.mime }).from(schema.assets).where(and(eq(schema.assets.id, String(a.fileId)), eq(schema.assets.workspaceId, workspaceId), isNull(schema.assets.deletedAt)));
      if (!asset) throw new AppError("NOT_FOUND", "File not found");
      return { ...asset, url: signedAssetUrl(asset.id, 3600), expiresInSec: 3600 };
    },
  },
  {
    name: "estimate", title: "Price a picture or video", description: "What a picture or video would cost in credits, and which model would make it. Spends nothing.", readOnly: true,
    input: z.object({ kind: z.enum(["image", "video"]), quality: Quality, aspect: Aspect, seconds: z.number().int().min(0).max(15).default(0), count: z.number().int().min(1).max(4).default(1) }),
    run: (a, call) => call("/estimate", { json: { kind: a.kind, quality: a.quality, aspect: a.aspect, durationSec: a.seconds, count: a.count } }),
  },
  {
    name: "make_picture", title: "Make a picture", description: "Starts making pictures. Credits are held until they are ready, and come back if it fails. Check progress with get_job.", readOnly: false,
    input: z.object({ prompt: z.string().min(3).max(4000), quality: Quality, aspect: Aspect, count: z.number().int().min(1).max(4).default(1), referenceIds: z.array(z.string().uuid()).max(4).default([]).describe("Pictures from the library to start from"), projectId: id("project").optional() }),
    run: (a, call) => call("/jobs", { json: { kind: "image", prompt: a.prompt, quality: a.quality, aspect: a.aspect, count: a.count, references: a.referenceIds, projectId: a.projectId, idempotencyKey: `mcp:${randomUUID()}` } }),
  },
  {
    name: "make_video", title: "Make a video", description: "Starts making a short video, from words or from a picture brought to life. Check progress with get_job.", readOnly: false,
    input: z.object({ prompt: z.string().min(3).max(4000), quality: Quality, aspect: z.enum(["16:9", "9:16", "1:1"]).default("16:9"), seconds: z.number().int().min(3).max(15).default(5), pictureId: id("picture").optional().describe("A picture to bring to life"), projectId: id("project").optional() }),
    run: (a, call) => call("/jobs", { json: { kind: "video", prompt: a.prompt, quality: a.quality, aspect: a.aspect, durationSec: a.seconds, references: a.pictureId ? [a.pictureId] : [], projectId: a.projectId, idempotencyKey: `mcp:${randomUUID()}` } }),
  },
  { name: "get_job", title: "Check a job", description: "How a picture or video is getting on, and the file it made when done.", readOnly: true, input: z.object({ jobId: id("job") }), run: (a, call) => call(`/jobs/${a.jobId}`) },
  { name: "list_workflows", title: "List workflows", description: "Saved workflows, with the steps that need filling in when they run.", readOnly: true, input: z.object({}), run: (_, call) => call("/workflows") },
  {
    name: "run_workflow", title: "Run a workflow", description: "Starts a saved workflow. inputs maps each 'Ask for words' step id to { text }. It never spends more than budget without asking.", readOnly: false,
    input: z.object({ workflowId: id("workflow"), inputs: z.record(z.string(), z.object({ text: z.string().max(4000).optional(), files: z.array(z.string().uuid()).max(8).optional() })).default({}), budget: Budget, projectId: id("project").optional() }),
    run: (a, call) => call(`/workflows/${a.workflowId}/run`, { json: { inputs: a.inputs, budget: a.budget, projectId: a.projectId } }),
  },
  { name: "list_agents", title: "List agents", description: "Agents that can be given a task: the built-in ones and the workspace's own.", readOnly: true, input: z.object({}), run: (_, call) => call("/agents") },
  {
    name: "ask_agent", title: "Give an agent a task", description: "Hands a task to an agent. It asks before spending, as its owner set it up, and never more than budget.", readOnly: false,
    input: z.object({ agentId: z.string().max(60).describe("An agent id from list_agents"), task: z.string().min(3).max(4000), budget: Budget, fileIds: z.array(z.string().uuid()).max(8).default([]) }),
    run: (a, call) => call(`/agents/${a.agentId}/run`, { json: { task: a.task, budget: a.budget, files: a.fileIds } }),
  },
  { name: "get_run", title: "Check a run", description: "How a workflow or agent run is getting on: its status, anything it is waiting to be asked, what it made and spent.", readOnly: true, input: z.object({ runId: id("run") }), run: (a, call) => call(`/runs/${a.runId}`) },
  {
    name: "answer_run", title: "Answer a run", description: "Says yes or no to a run that is waiting: an approval, a price, or a question. Pass step for workflows.", readOnly: false,
    input: z.object({ runId: id("run"), step: z.string().max(31).optional(), yes: z.boolean(), text: z.string().max(2000).default("") }),
    run: (a, call) => call(`/runs/${a.runId}/answer`, { json: { step: a.step, yes: a.yes, text: a.text } }),
  },
];

const listed = TOOLS.map((t) => ({ name: t.name, title: t.title, description: t.description, inputSchema: z.toJSONSchema(t.input), annotations: { readOnlyHint: t.readOnly, destructiveHint: false, openWorldHint: false } }));

interface Rpc { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> }
const reply = (id: Rpc["id"], result: unknown) => ({ jsonrpc: "2.0", id, result });
const failure = (id: Rpc["id"], code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

/** The routes. `inner` sends a request through the API with the caller's own key. */
export function mcpRoutes(inner: (path: string, init: RequestInit) => Promise<Response>) {
  const app = new Hono<ApiEnv>();
  app.get("/mcp", (c) => c.json(failure(null, -32000, "Send JSON-RPC by POST."), 405));
  app.delete("/mcp", (c) => c.body(null, 405));

  app.post("/mcp", async (c) => {
    const { db, who } = c.var;
    if (!who.keyId) throw new AppError("UNAUTHENTICATED", "Connect with a developer key: Authorization: Bearer uci_...");
    const auth = c.req.header("authorization") ?? "";
    const call: Call = async (path, init = {}) => {
      const res = await inner(path, { method: init.method ?? (init.json === undefined ? "GET" : "POST"), headers: { authorization: auth, ...(init.json === undefined ? {} : { "content-type": "application/json" }) }, body: init.json === undefined ? undefined : JSON.stringify(init.json) });
      const parsed = (await res.json().catch(() => ({}))) as { data?: unknown; error?: string };
      if (!res.ok) throw new AppError("INVALID", parsed.error ?? `Refused (${res.status})`);
      return parsed.data;
    };
    const raw = await c.req.json().catch(() => null) as Rpc | Rpc[] | null;
    if (!raw || (Array.isArray(raw) && raw.length === 0)) return c.json(failure(null, -32700, "Parse error"), 400);
    const handle = async (m: Rpc): Promise<unknown | null> => {
      if (m.id === undefined) return null; // A notification: nothing to say back.
      if (m.method === "initialize") {
        const asked = String(m.params?.protocolVersion ?? "");
        return reply(m.id, { protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[0], capabilities: { tools: { listChanged: false } }, serverInfo: { name: "toffeepix", title: "ToffeePix", version: "1.0.0" }, instructions: "Makes pictures, videos, sounds and films in the person's ToffeePix workspace. Price things with estimate first. Making things spends the workspace's credits; runs never spend more than the budget you give them without asking. A test key makes free labelled samples." });
      }
      if (m.method === "ping") return reply(m.id, {});
      if (m.method === "tools/list") return reply(m.id, { tools: listed });
      if (m.method === "tools/call") {
        const tool = TOOLS.find((t) => t.name === m.params?.name);
        if (!tool) return failure(m.id, -32602, `No tool called ${String(m.params?.name)}`);
        const args = tool.input.safeParse(m.params?.arguments ?? {});
        if (!args.success) return reply(m.id, { isError: true, content: [{ type: "text", text: args.error.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; ") }] });
        try {
          const result = await tool.run(args.data as Record<string, unknown>, call, { db, workspaceId: who.workspaceId });
          return reply(m.id, { content: [{ type: "text", text: JSON.stringify(result ?? null) }], structuredContent: Array.isArray(result) ? { items: result } : result ?? {} });
        } catch (error) {
          return reply(m.id, { isError: true, content: [{ type: "text", text: error instanceof AppError ? error.message : "Something went wrong on our side." }] });
        }
      }
      return failure(m.id, -32601, `Unknown method ${String(m.method)}`);
    };
    if (Array.isArray(raw)) {
      const out = (await Promise.all(raw.slice(0, 20).map(handle))).filter((r) => r !== null);
      return out.length === 0 ? c.body(null, 202) : c.json(out);
    }
    const out = await handle(raw);
    return out === null ? c.body(null, 202) : c.json(out);
  });
  return app;
}
