import { sql } from "drizzle-orm";
import { bigint, boolean, index, integer, jsonb, pgTable, primaryKey, real, text, timestamp, unique, uniqueIndex, uuid, type AnyPgColumn } from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().defaultRandom();
const at = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => at("created_at").notNull().defaultNow();
const updatedAt = () => at("updated_at").notNull().defaultNow();

/* ---------- People (better-auth) ---------- */

export const users = pgTable("users", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const sessions = pgTable("sessions", {
  id: id(),
  expiresAt: at("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
}, (t) => [index("sessions_user").on(t.userId)]);

export const accounts = pgTable("accounts", {
  id: id(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: at("access_token_expires_at"),
  refreshTokenExpiresAt: at("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("accounts_user").on(t.userId)]);

export const verifications = pgTable("verifications", {
  id: id(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: at("expires_at").notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("verifications_identifier").on(t.identifier)]);

/* ---------- Workspaces ---------- */

export interface Prefs { quality?: "economy" | "standard" | "premium"; aspect?: string; language?: string; lookId?: string }

export const workspaces = pgTable("workspaces", {
  id: id(),
  name: text("name").notNull(),
  /** Set for the workspace made at sign-up: one per person. */
  personalOwnerId: uuid("personal_owner_id").unique().references(() => users.id, { onDelete: "cascade" }),
  plan: text("plan").notNull().default("free"),
  planEndsAt: at("plan_ends_at"),
  createdAt: createdAt(),
});

export const workspaceMembers = pgTable("workspace_members", {
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: text("role", { enum: ["owner", "admin", "member", "viewer"] }).notNull().default("member"),
  /** What this person likes to start with. */
  prefs: jsonb("prefs").$type<Prefs>().notNull().default({}),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.workspaceId, t.userId] }), index("workspace_members_user").on(t.userId)]);

const workspaceId = () => uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" });

/* ---------- Creative work ---------- */

export const projects = pgTable("projects", {
  id: id(),
  workspaceId: workspaceId(),
  name: text("name").notNull(),
  brief: text("brief").notNull().default(""),
  /** Who the work is for, when that is a client. */
  client: text("client").notNull().default(""),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  archivedAt: at("archived_at"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("projects_workspace").on(t.workspaceId, t.updatedAt)]);

export const brands = pgTable("brands", {
  id: id(),
  workspaceId: workspaceId(),
  name: text("name").notNull(),
  website: text("website").notNull().default(""),
  description: text("description").notNull().default(""),
  tone: text("tone").notNull().default(""),
  audience: text("audience").notNull().default(""),
  visualStyle: text("visual_style").notNull().default(""),
  colors: jsonb("colors").$type<string[]>().notNull().default([]),
  /** A pair of typefaces for designs. */
  fonts: text("fonts").notNull().default(""),
  logoId: uuid("logo_id"),
  /** What designs must always or never do. */
  rules: text("rules").notNull().default(""),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("brands_workspace").on(t.workspaceId)]);

/** A Copilot plan or a marketing campaign: what will be made, at what price, waiting for approval. */
export const plans = pgTable("plans", {
  id: id(),
  workspaceId: workspaceId(),
  projectId: uuid("project_id").references(() => projects.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  kind: text("kind", { enum: ["copilot", "campaign"] }).notNull(),
  request: text("request").notNull(),
  content: jsonb("content").$type<Record<string, unknown>>().notNull(),
  status: text("status", { enum: ["draft", "approved"] }).notNull().default("draft"),
  sample: boolean("sample").notNull().default(false),
  approvedAt: at("approved_at"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("plans_workspace").on(t.workspaceId, t.createdAt)]);

/** A film being planned and made: its shots, sound and cut. */
export const films = pgTable("films", {
  id: id(),
  workspaceId: workspaceId(),
  projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  content: jsonb("content").$type<Record<string, unknown>>().notNull(),
  sample: boolean("sample").notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("films_workspace").on(t.workspaceId, t.updatedAt)]);

/** Someone who appears again and again, kept the same each time. */
export const characters = pgTable("characters", {
  id: id(),
  workspaceId: workspaceId(),
  name: text("name").notNull(),
  /** Made up, the account holder, or a real person who said yes. */
  identity: text("identity", { enum: ["invented", "me", "agreed"] }).notNull(),
  consentAt: at("consent_at"),
  consentBy: uuid("consent_by"),
  appearance: text("appearance").notNull().default(""),
  clothing: text("clothing").notNull().default(""),
  manner: text("manner").notNull().default(""),
  voice: text("voice").notNull().default(""),
  references: jsonb("reference_ids").$type<string[]>().notNull().default([]),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("characters_workspace").on(t.workspaceId, t.updatedAt)]);

export const JOB_STATUSES = ["queued", "processing", "completed", "failed", "cancelled"] as const;

export const jobs = pgTable("generation_jobs", {
  id: id(),
  workspaceId: workspaceId(),
  projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
  planId: uuid("plan_id").references(() => plans.id, { onDelete: "set null" }),
  filmId: uuid("film_id").references(() => films.id, { onDelete: "set null" }),
  runId: uuid("run_id").references(() => runs.id, { onDelete: "set null" }),
  designId: uuid("design_id").references(() => designs.id, { onDelete: "set null" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  kind: text("kind", { enum: ["image", "video", "audio", "model"] }).notNull(),
  modelId: text("model_id").notNull(),
  provider: text("provider").notNull(),
  input: jsonb("input").$type<Record<string, unknown>>().notNull(),
  status: text("status", { enum: JOB_STATUSES }).notNull().default("queued"),
  creditsReserved: integer("credits_reserved").notNull(),
  creditsCharged: integer("credits_charged").notNull().default(0),
  /** Provider cost in millionths of a US dollar. */
  costMicros: bigint("cost_micros", { mode: "number" }).notNull(),
  providerRequestId: text("provider_request_id"),
  providerMeta: jsonb("provider_meta").$type<Record<string, unknown>>().notNull().default({}),
  errorCode: text("error_code"),
  errorMessage: text("error_message"),
  attempts: integer("attempts").notNull().default(0),
  idempotencyKey: text("idempotency_key").notNull(),
  nextRunAt: at("next_run_at").notNull().defaultNow(),
  lockedUntil: at("locked_until"),
  startedAt: at("started_at"),
  finishedAt: at("finished_at"),
  createdAt: createdAt(),
}, (t) => [
  unique("jobs_idempotency").on(t.workspaceId, t.idempotencyKey),
  index("jobs_workspace").on(t.workspaceId, t.createdAt),
  index("jobs_runnable").on(t.nextRunAt).where(sql`status in ('queued', 'processing')`),
  index("jobs_request").on(t.providerRequestId),
  index("jobs_film").on(t.filmId),
  index("jobs_run").on(t.runId),
  index("jobs_design").on(t.designId),
]);

/** Every step a job went through, for support and for the job timeline. */
export const jobEvents = pgTable("job_events", {
  id: id(),
  jobId: uuid("job_id").notNull().references(() => jobs.id, { onDelete: "cascade" }),
  step: text("step").notNull(),
  detail: text("detail"),
  createdAt: createdAt(),
}, (t) => [index("job_events_job").on(t.jobId, t.createdAt)]);

/** Extra facts about a file. `peaks` draws an audio file's waveform. */
export interface AssetDetails { peaks?: number[]; use?: "voice" | "music" | "sound"; voice?: string; madeBy?: string; filmId?: string; triangles?: number }

export const assets = pgTable("assets", {
  id: id(),
  workspaceId: workspaceId(),
  projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
  jobId: uuid("job_id").references(() => jobs.id, { onDelete: "set null" }),
  /** A "helper" is a file a tool needed, such as a painted mask. It is never listed. */
  source: text("source", { enum: ["generated", "upload", "helper"] }).notNull(),
  kind: text("kind", { enum: ["image", "video", "audio", "model"] }).notNull(),
  /** The file this one was edited from. */
  parentId: uuid("parent_id").references((): AnyPgColumn => assets.id, { onDelete: "set null" }),
  title: text("title").notNull().default(""),
  mime: text("mime").notNull(),
  bytes: bigint("bytes", { mode: "number" }).notNull(),
  width: integer("width"),
  height: integer("height"),
  durationMs: integer("duration_ms"),
  storageKey: text("storage_key").notNull(),
  posterKey: text("poster_key"),
  /** What is in the file, in plain words, for search. Written by the worker. */
  caption: text("caption").notNull().default(""),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  embedding: real("embedding").array(),
  describedAt: at("described_at"),
  /** A short code for how a picture looks, to spot copies. */
  fingerprint: text("fingerprint"),
  details: jsonb("details").$type<AssetDetails>().notNull().default({}),
  /** The last quality check. */
  review: jsonb("review").$type<Record<string, unknown>>(),
  /** The person marked it usable: the basis of cost per approved deliverable. */
  approvedAt: at("approved_at"),
  deletedAt: at("deleted_at"),
  createdAt: createdAt(),
}, (t) => [index("assets_workspace").on(t.workspaceId, t.createdAt), index("assets_job").on(t.jobId), index("assets_parent").on(t.parentId)]);

/* ---------- Saved looks, products, designs and worlds ---------- */

/** A way of making pictures look, saved once and used anywhere. */
export const looks = pgTable("looks", {
  id: id(),
  workspaceId: workspaceId(),
  name: text("name").notNull(),
  /** Words added to every prompt. */
  words: text("words").notNull(),
  colors: jsonb("colors").$type<string[]>().notNull().default([]),
  references: jsonb("reference_ids").$type<string[]>().notNull().default([]),
  createdAt: createdAt(),
}, (t) => [index("looks_workspace").on(t.workspaceId)]);

/** Something for sale, and what is true about it. */
export const products = pgTable("products", {
  id: id(),
  workspaceId: workspaceId(),
  name: text("name").notNull(),
  facts: text("facts").notNull().default(""),
  references: jsonb("reference_ids").$type<string[]>().notNull().default([]),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("products_workspace").on(t.workspaceId)]);

const studioTable = (name: string) => pgTable(name, {
  id: id(),
  workspaceId: workspaceId(),
  projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  content: jsonb("content").$type<Record<string, unknown>>().notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index(`${name}_workspace`).on(t.workspaceId, t.updatedAt)]);

/** Posts and posters whose words and pictures stay editable. */
export const designs = studioTable("designs");
/** A place built in 3D, kept so it can be changed and filmed again. */
export const worlds = studioTable("worlds");

export const worldVersions = pgTable("world_versions", {
  id: id(),
  worldId: uuid("world_id").notNull().references(() => worlds.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  content: jsonb("content").$type<Record<string, unknown>>().notNull(),
  createdAt: createdAt(),
}, (t) => [index("world_versions_world").on(t.worldId, t.createdAt)]);

/* ---------- Automation ---------- */

/** A set of steps that can be run again and again. */
export const workflows = pgTable("workflows", {
  id: id(),
  workspaceId: workspaceId(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  content: jsonb("content").$type<Record<string, unknown>>().notNull(),
  /** When it runs by itself, and with what. */
  schedule: jsonb("schedule").$type<Record<string, unknown>>(),
  nextRunAt: at("next_run_at"),
  version: integer("version").notNull().default(1),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("workflows_workspace").on(t.workspaceId, t.updatedAt), index("workflows_due").on(t.nextRunAt)]);

/** A helper with a job, a set of tools and a spending limit. */
export const agents = pgTable("agents", {
  id: id(),
  workspaceId: workspaceId(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  purpose: text("purpose").notNull().default(""),
  instructions: text("instructions").notNull().default(""),
  tools: jsonb("tools").$type<string[]>().notNull().default([]),
  budget: integer("budget").notNull().default(50),
  /** When it must ask before spending. */
  asks: text("asks", { enum: ["always", "once", "never"] }).notNull().default("always"),
  /** What it has been told to remember. */
  memory: text("memory").notNull().default(""),
  version: integer("version").notNull().default(1),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("agents_workspace").on(t.workspaceId, t.updatedAt)]);

export const RUN_STATUSES = ["running", "waiting", "done", "failed", "stopped"] as const;

/** One run of a workflow or an agent. */
export const runs = pgTable("runs", {
  id: id(),
  workspaceId: workspaceId(),
  workflowId: uuid("workflow_id").references(() => workflows.id, { onDelete: "set null" }),
  agentId: uuid("agent_id").references(() => agents.id, { onDelete: "set null" }),
  parentId: uuid("parent_id").references((): AnyPgColumn => runs.id, { onDelete: "cascade" }),
  projectId: uuid("project_id").references((): AnyPgColumn => projects.id, { onDelete: "set null" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  startedBy: text("started_by", { enum: ["person", "schedule", "api", "run"] }).notNull().default("person"),
  status: text("status", { enum: RUN_STATUSES }).notNull().default("running"),
  /** The most credits it may spend. */
  budget: integer("budget").notNull(),
  content: jsonb("content").$type<Record<string, unknown>>().notNull(),
  note: text("note").notNull().default(""),
  nextAt: at("next_at").notNull().defaultNow(),
  lockedUntil: at("locked_until"),
  createdAt: createdAt(),
  finishedAt: at("finished_at"),
}, (t) => [index("runs_workspace").on(t.workspaceId, t.createdAt), index("runs_due").on(t.nextAt).where(sql`status = 'running'`), index("runs_workflow").on(t.workflowId), index("runs_agent").on(t.agentId)]);

/* ---------- Teams and clients ---------- */

export const invites = pgTable("invites", {
  id: id(),
  workspaceId: workspaceId(),
  role: text("role", { enum: ["admin", "member", "viewer"] }).notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  expiresAt: at("expires_at").notNull(),
  usedBy: uuid("used_by").references(() => users.id, { onDelete: "set null" }),
  usedAt: at("used_at"),
  createdAt: createdAt(),
}, (t) => [index("invites_workspace").on(t.workspaceId)]);

/** A link that lets a client look at a project's files and answer, without an account. */
export const shares = pgTable("shares", {
  id: id(),
  workspaceId: workspaceId(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  assetIds: jsonb("asset_ids").$type<string[]>().notNull(),
  note: text("note").notNull().default(""),
  mayDownload: boolean("may_download").notNull().default(false),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  expiresAt: at("expires_at").notNull(),
  closedAt: at("closed_at"),
  createdAt: createdAt(),
}, (t) => [index("shares_project").on(t.projectId)]);

/** What a client said about one file. */
export const shareAnswers = pgTable("share_answers", {
  id: id(),
  shareId: uuid("share_id").notNull().references(() => shares.id, { onDelete: "cascade" }),
  assetId: uuid("asset_id").notNull().references(() => assets.id, { onDelete: "cascade" }),
  who: text("who").notNull(),
  verdict: text("verdict", { enum: ["yes", "change", "comment"] }).notNull(),
  text: text("text").notNull().default(""),
  createdAt: createdAt(),
}, (t) => [index("share_answers_share").on(t.shareId, t.createdAt)]);

/* ---------- Templates ---------- */

export const templates = pgTable("templates", {
  id: id(),
  workspaceId: workspaceId(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  kind: text("kind", { enum: ["workflow", "agent", "look"] }).notNull(),
  title: text("title").notNull(),
  about: text("about").notNull().default(""),
  content: jsonb("content").$type<Record<string, unknown>>().notNull(),
  /** Shown to everyone only after the owner of the site has looked at it. */
  status: text("status", { enum: ["waiting", "live", "refused"] }).notNull().default("waiting"),
  uses: integer("uses").notNull().default(0),
  reports: integer("reports").notNull().default(0),
  createdAt: createdAt(),
}, (t) => [index("templates_status").on(t.status, t.createdAt)]);

export const templateReviews = pgTable("template_reviews", {
  templateId: uuid("template_id").notNull().references(() => templates.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  stars: integer("stars").notNull(),
  text: text("text").notNull().default(""),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.templateId, t.userId] })]);

/* ---------- Developers ---------- */

export const apiKeys = pgTable("api_keys", {
  id: id(),
  workspaceId: workspaceId(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  /** The key itself is shown once and never kept. */
  keyHash: text("key_hash").notNull().unique(),
  hint: text("hint").notNull(),
  /** A test key makes labelled samples and spends nothing. */
  test: boolean("test").notNull().default(false),
  readOnly: boolean("read_only").notNull().default(false),
  lastUsedAt: at("last_used_at"),
  revokedAt: at("revoked_at"),
  createdAt: createdAt(),
}, (t) => [index("api_keys_workspace").on(t.workspaceId)]);

export const apiLogs = pgTable("api_logs", {
  id: id(),
  workspaceId: workspaceId(),
  keyId: uuid("key_id").references(() => apiKeys.id, { onDelete: "set null" }),
  method: text("method").notNull(),
  path: text("path").notNull(),
  status: integer("status").notNull(),
  tookMs: integer("took_ms").notNull(),
  createdAt: createdAt(),
}, (t) => [index("api_logs_workspace").on(t.workspaceId, t.createdAt)]);

/** Web addresses told when something finishes. */
export const hooks = pgTable("hooks", {
  id: id(),
  workspaceId: workspaceId(),
  url: text("url").notNull(),
  secret: text("secret").notNull(),
  events: jsonb("events").$type<string[]>().notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
}, (t) => [index("hooks_workspace").on(t.workspaceId)]);

export const hookDeliveries = pgTable("hook_deliveries", {
  id: id(),
  hookId: uuid("hook_id").notNull().references(() => hooks.id, { onDelete: "cascade" }),
  event: text("event").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  status: text("status", { enum: ["waiting", "sent", "failed"] }).notNull().default("waiting"),
  attempts: integer("attempts").notNull().default(0),
  answer: integer("answer"),
  nextAt: at("next_at").notNull().defaultNow(),
  createdAt: createdAt(),
}, (t) => [index("hook_deliveries_due").on(t.nextAt).where(sql`status = 'waiting'`), index("hook_deliveries_hook").on(t.hookId, t.createdAt)]);

/* ---------- Money ---------- */

/** Credits arrive in lots. Each lot keeps what is left and when it expires. */
export const creditLots = pgTable("credit_lots", {
  id: id(),
  workspaceId: workspaceId(),
  kind: text("kind", { enum: ["trial", "subscription", "purchased", "promotional", "adjustment"] }).notNull(),
  amount: integer("amount").notNull(),
  remaining: integer("remaining").notNull(),
  expiresAt: at("expires_at"),
  /** Stops the same grant landing twice. */
  grantKey: text("grant_key").notNull().unique(),
  createdAt: createdAt(),
}, (t) => [index("credit_lots_workspace").on(t.workspaceId)]);

/** Credits set aside for a running job, by the lot they came from. */
export const creditHolds = pgTable("credit_holds", {
  id: id(),
  jobId: uuid("job_id").notNull().references(() => jobs.id, { onDelete: "cascade" }),
  lotId: uuid("lot_id").notNull().references(() => creditLots.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(),
  state: text("state", { enum: ["held", "settled", "released"] }).notNull().default("held"),
}, (t) => [index("credit_holds_job").on(t.jobId)]);

/** Append-only ledger. Its sum always equals the credits left in the lots. */
export const creditTransactions = pgTable("credit_transactions", {
  id: id(),
  workspaceId: workspaceId(),
  type: text("type", { enum: ["grant", "reserve", "settle", "release", "expire"] }).notNull(),
  amount: integer("amount").notNull(),
  jobId: uuid("job_id").references(() => jobs.id, { onDelete: "set null" }),
  lotId: uuid("lot_id").references(() => creditLots.id, { onDelete: "set null" }),
  note: text("note").notNull().default(""),
  createdAt: createdAt(),
}, (t) => [index("credit_transactions_workspace").on(t.workspaceId, t.createdAt)]);

export const payments = pgTable("payments", {
  id: id(),
  /** Payments are kept for the books after an account is deleted. */
  workspaceId: uuid("workspace_id").references(() => workspaces.id, { onDelete: "set null" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  provider: text("provider").notNull().default("razorpay"),
  sku: text("sku").notNull(),
  amountMinor: integer("amount_minor").notNull(),
  currency: text("currency").notNull(),
  providerOrderId: text("provider_order_id").notNull(),
  providerPaymentId: text("provider_payment_id"),
  status: text("status", { enum: ["created", "paid", "failed"] }).notNull().default("created"),
  paidAt: at("paid_at"),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("payments_order").on(t.provider, t.providerOrderId), index("payments_workspace").on(t.workspaceId)]);

/* ---------- Operations ---------- */

export const auditLogs = pgTable("audit_logs", {
  id: id(),
  workspaceId: uuid("workspace_id"),
  userId: uuid("user_id"),
  action: text("action").notNull(),
  target: text("target").notNull().default(""),
  detail: jsonb("detail").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: createdAt(),
}, (t) => [index("audit_logs_created").on(t.createdAt)]);

export const usageEvents = pgTable("usage_events", {
  id: id(),
  workspaceId: uuid("workspace_id"),
  userId: uuid("user_id"),
  name: text("name").notNull(),
  props: jsonb("props").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: createdAt(),
}, (t) => [index("usage_events_name").on(t.name, t.createdAt)]);

/** Fixed-window request counters. */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").notNull(),
  windowStart: at("window_start").notNull(),
  hits: integer("hits").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.key, t.windowStart] })]);
