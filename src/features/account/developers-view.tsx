"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, KeyRound, Plus, Send, Trash2, Webhook } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { api, problem, type DevHook, type DevKey } from "@/client/api";
import { useDevHooks, useDevKeys, useDevUsage, useTeam } from "@/client/hooks";
import { Dialog, Field, Problem, Spinner, useSay } from "@/components/ui";
import { PageHead } from "@/features/shell/shell";
import { EVENTS, EVENT_NAMES, type EventName } from "@/lib/events";

const when = (at: string | null) => (at ? new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "never");

function useOrigin(): string {
  const [origin, setOrigin] = useState("https://your-studio");
  useEffect(() => setOrigin(window.location.origin), []);
  return origin;
}

function CopyBox({ label, value, mono = true }: { label: string; value: string; mono?: boolean }) {
  const say = useSay();
  const [done, setDone] = useState(false);
  const copy = () => void navigator.clipboard.writeText(value).then(() => { setDone(true); setTimeout(() => setDone(false), 1600); }, () => say("Copy it by hand", "bad"));
  return (
    <div className="flex min-w-0 items-stretch gap-2">
      <input readOnly value={value} aria-label={label} onFocus={(e) => e.target.select()} className={`input min-w-0 flex-1 bg-paper text-[13px] ${mono ? "font-mono" : ""}`} />
      <button type="button" className="btn btn-plain shrink-0" onClick={copy} aria-label={`Copy ${label.toLowerCase()}`}>{done ? <Check size={17} /> : <Copy size={17} />}</button>
    </div>
  );
}

function Code({ children }: { children: string }) {
  return <pre tabIndex={0} className="overflow-x-auto rounded-2xl border border-line bg-[#050506] outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent px-4 py-3 font-mono text-[12.5px] leading-relaxed text-[#e5e7eb]"><code>{children}</code></pre>;
}

function Section({ id, title, lead, action, children }: { id: string; title: string; lead?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mb-14 min-w-0">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 id={id} className="text-2xl">{title}</h2>{lead && <p className="mt-1 max-w-2xl text-muted">{lead}</p>}</div>{action}</div>
      {children}
    </section>
  );
}

export function DevelopersView() {
  const origin = useOrigin();
  return (
    <div className="mx-auto max-w-4xl">
      <PageHead title="Build on the studio">Your own programs, other apps and AI assistants can use the studio with a key. They get the same checks, prices and limits you do.</PageHead>
      <Keys />
      <Assistant origin={origin} />
      <Hooks />
      <Usage />
      <Reference origin={origin} />
    </div>
  );
}

function Keys() {
  const keys = useDevKeys();
  const say = useSay();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [test, setTest] = useState(true);
  const [readOnly, setReadOnly] = useState(false);
  const [made, setMade] = useState("");
  const make = useMutation({ mutationFn: () => api<{ key: string }>("/developers/keys", { json: { name: name.trim(), test, readOnly } }), onSuccess: (r) => { setMade(r.key); void client.invalidateQueries({ queryKey: ["dev-keys"] }); }, onError: (e) => say(problem(e), "bad") });
  const off = useMutation({ mutationFn: (id: string) => api(`/developers/keys/${id}`, { method: "DELETE" }), onSuccess: () => void client.invalidateQueries({ queryKey: ["dev-keys"] }), onError: (e) => say(problem(e), "bad") });
  const begin = () => { setName(""); setTest(true); setReadOnly(false); setMade(""); setOpen(true); };
  const live = (keys.data ?? []).filter((k) => !k.revokedAt);
  return (
    <Section id="keys" title="Keys" lead="A key acts as you, in this workspace. Test keys make free labelled samples, so you can build without spending." action={<button type="button" className="btn btn-primary" onClick={begin}><Plus size={18} />Make a key</button>}>
      {keys.isError ? <Problem>{problem(keys.error)}</Problem> : live.length === 0 ? <p className="rounded-3xl bg-paper px-5 py-4 text-muted">No keys yet.</p> : (
        <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface">
          {live.map((k: DevKey) => (
            <li key={k.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
              <KeyRound size={18} className="text-muted" aria-hidden="true" />
              <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2 font-medium">{k.name}<span className={`rounded-full px-2 py-0.5 text-[12px] font-medium ${k.test ? "bg-violet-wash text-violet-deep" : "bg-green-wash text-green-deep"}`}>{k.test ? "Test" : "Live"}</span>{k.readOnly && <span className="rounded-full bg-paper px-2 py-0.5 text-[12px] text-soft">Look only</span>}</span>
                <span className="nums text-[13px] text-muted">uci_{k.test ? "test" : "live"}_...{k.hint} · used {when(k.lastUsedAt)} · made by {k.mine ? "you" : k.by}</span></span>
              <button type="button" className="btn btn-quiet btn-small" disabled={off.isPending} onClick={() => off.mutate(k.id)}>Turn off</button>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={open} onClose={() => setOpen(false)} title={made ? "Your new key" : "Make a key"}>
        {made ? (
          <div className="grid gap-4">
            <p className="rounded-2xl bg-warn-wash px-4 py-3 text-sm text-warn">Copy it now. It is shown once and never again. Keep it secret, like a password.</p>
            <CopyBox label="Key" value={made} />
            <button type="button" className="btn btn-plain" onClick={() => setOpen(false)}>Done</button>
          </div>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); make.mutate(); }} className="grid gap-4">
            <Field label="What it is for">{(ids) => <input {...ids} className="input" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Shop sync" />}</Field>
            <label className="flex items-start gap-3 rounded-2xl border border-line p-4"><input type="checkbox" className="mt-1 h-5 w-5 accent-violet" checked={test} onChange={(e) => setTest(e.target.checked)} /><span><span className="block font-medium">Test key</span><span className="text-sm text-muted">Makes free samples. Turn this off for real work that spends credits.</span></span></label>
            <label className="flex items-start gap-3 rounded-2xl border border-line p-4"><input type="checkbox" className="mt-1 h-5 w-5 accent-accent" checked={readOnly} onChange={(e) => setReadOnly(e.target.checked)} /><span><span className="block font-medium">Look only</span><span className="text-sm text-muted">Can read projects and files, but cannot make or change anything.</span></span></label>
            <button type="submit" className="btn btn-primary" disabled={!name.trim() || make.isPending}>{make.isPending && <Spinner label="Making it" />}Make the key</button>
          </form>
        )}
      </Dialog>
    </Section>
  );
}

function Assistant({ origin }: { origin: string }) {
  const url = `${origin}/api/v1/mcp`;
  return (
    <Section id="assistant" title="Use it from an AI assistant" lead="Claude, ChatGPT, Cursor and other assistants that speak MCP can price, make and check work here, run your workflows and give tasks to your agents.">
      <div className="grid gap-4 rounded-[28px] border border-line bg-surface p-5">
        <CopyBox label="Assistant address" value={url} />
        <p className="text-sm text-muted">Add it as a remote server with your key in the Authorization header. For Claude Code:</p>
        <Code>{`claude mcp add --transport http uci-studio ${url} \\\n  --header "Authorization: Bearer uci_test_..."`}</Code>
        <p className="text-sm text-muted">The assistant can only do what the key can. A look-only key cannot make anything, and runs never spend more than the budget the assistant gives them without asking you.</p>
      </div>
    </Section>
  );
}

function Hooks() {
  const team = useTeam();
  const hooks = useDevHooks();
  const say = useSay();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState<Set<EventName>>(new Set(["job.done", "run.waiting"]));
  const [secret, setSecret] = useState("");
  const runs = team.data?.role === "owner" || team.data?.role === "admin";
  const refresh = () => void client.invalidateQueries({ queryKey: ["dev-hooks"] });
  const add = useMutation({ mutationFn: () => api<{ secret: string }>("/developers/hooks", { json: { url: url.trim(), events: [...events] } }), onSuccess: (r) => { setSecret(r.secret); refresh(); }, onError: (e) => say(problem(e), "bad") });
  const flip = useMutation({ mutationFn: (h: DevHook) => api(`/developers/hooks/${h.id}`, { method: "PATCH", json: { active: !h.active } }), onSuccess: refresh });
  const test = useMutation({ mutationFn: (id: string) => api(`/developers/hooks/${id}/test`, { json: {} }), onSuccess: () => { say("Sent a test. It arrives in a few seconds."); setTimeout(refresh, 4000); }, onError: (e) => say(problem(e), "bad") });
  const remove = useMutation({ mutationFn: (id: string) => api(`/developers/hooks/${id}`, { method: "DELETE" }), onSuccess: refresh });
  const pick = (e: EventName) => setEvents((now) => { const next = new Set(now); if (next.has(e)) next.delete(e); else next.add(e); return next; });
  return (
    <Section id="hooks" title="Tell other apps when things happen" lead="We post a signed message to your address, such as an n8n or Zapier webhook, as soon as something is ready or needs you." action={runs ? <button type="button" className="btn btn-plain" onClick={() => { setUrl(""); setSecret(""); setOpen(true); }}><Webhook size={17} />Add an address</button> : undefined}>
      {(hooks.data ?? []).length === 0 ? <p className="rounded-3xl bg-paper px-5 py-4 text-muted">{runs ? "No addresses yet." : "Only the owner or an admin can add addresses."}</p> : (
        <ul className="grid gap-3">
          {(hooks.data ?? []).map((h) => (
            <li key={h.id} className={`rounded-3xl border bg-surface p-4 ${h.active ? "border-line" : "border-dashed border-field opacity-70"}`}>
              <div className="flex flex-wrap items-center gap-2"><span className="min-w-0 flex-1 truncate font-mono text-[13px]">{h.url}</span>
                {runs && <><button type="button" className="btn btn-quiet btn-small" onClick={() => test.mutate(h.id)} disabled={!h.active}><Send size={15} />Test</button><button type="button" className="btn btn-quiet btn-small" onClick={() => flip.mutate(h)}>{h.active ? "Pause" : "Resume"}</button><button type="button" className="btn btn-icon btn-quiet" aria-label="Remove this address" onClick={() => remove.mutate(h.id)}><Trash2 size={16} /></button></>}</div>
              <div className="mt-2 flex flex-wrap gap-1.5">{h.events.map((e) => <span key={e} className="rounded-full bg-paper px-2.5 py-0.5 font-mono text-[12px] text-soft">{e}</span>)}</div>
              <p className="nums mt-2 text-[13px] text-muted">{h.sent} sent{h.failed > 0 && <span className="text-red-deep">, {h.failed} failed</span>}{h.waiting > 0 && `, ${h.waiting} waiting`}</p>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={open} onClose={() => setOpen(false)} title={secret ? "Address added" : "Add an address"}>
        {secret ? (
          <div className="grid gap-4">
            <p className="text-sm text-muted">Use this secret to check each message really came from us. It is shown once.</p>
            <CopyBox label="Signing secret" value={secret} />
            <button type="button" className="btn btn-plain" onClick={() => setOpen(false)}>Done</button>
          </div>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); add.mutate(); }} className="grid gap-4">
            <Field label="Address" hint="Must start with https://">{(ids) => <input {...ids} className="input font-mono text-[14px]" type="url" required maxLength={500} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://n8n.example.com/webhook/uci" />}</Field>
            <fieldset className="min-w-0"><legend className="mb-2 text-sm font-medium">Tell it when</legend>
              <div className="grid gap-2">{EVENT_NAMES.map((e) => (
                <label key={e} className="flex items-start gap-3 rounded-2xl px-1 py-1"><input type="checkbox" className="mt-1 h-[18px] w-[18px] accent-accent" checked={events.has(e)} onChange={() => pick(e)} /><span><span className="font-mono text-[13px]">{e}</span><span className="block text-sm text-muted">{EVENTS[e]}</span></span></label>
              ))}</div>
            </fieldset>
            <button type="submit" className="btn btn-primary" disabled={!url.trim() || events.size === 0 || add.isPending}>{add.isPending && <Spinner label="Adding" />}Add it</button>
          </form>
        )}
      </Dialog>
    </Section>
  );
}

/** Every one of the last n days, with nothing for the days without requests, so the bars keep their width. */
function lastDays(seen: { day: string; ok: number; bad: number }[], n: number): { day: string; ok: number; bad: number }[] {
  const byDay = new Map(seen.map((d) => [d.day, d]));
  return Array.from({ length: n }, (_, i) => {
    const at = new Date(Date.now() - (n - 1 - i) * 86_400_000);
    const day = `${at.getUTCFullYear()}-${String(at.getUTCMonth() + 1).padStart(2, "0")}-${String(at.getUTCDate()).padStart(2, "0")}`;
    return byDay.get(day) ?? { day, ok: 0, bad: 0 };
  });
}

function Usage() {
  const usage = useDevUsage();
  const days = lastDays(usage.data?.daily ?? [], 14);
  const most = Math.max(1, ...days.map((d) => d.ok + d.bad));
  const total = days.reduce((n, d) => n + d.ok + d.bad, 0);
  const failed = days.reduce((n, d) => n + d.bad, 0);
  return (
    <Section id="usage" title="Requests" lead="The last two weeks of requests made with this workspace's keys.">
      {total === 0 ? <p className="rounded-3xl bg-paper px-5 py-4 text-muted">None yet.</p> : (
        <div className="grid gap-5 rounded-[28px] border border-line bg-surface p-5">
          <p className="nums text-sm"><strong className="text-2xl font-semibold">{total}</strong> <span className="text-muted">requests, {failed} refused or failed</span></p>
          <div className="flex h-28 items-end gap-1.5" role="img" aria-label={`Requests a day for ${days.length} days, most ${most}`}>
            {days.map((d) => (
              <div key={d.day} className="group relative flex h-full flex-1 flex-col justify-end" title={`${d.day}: ${d.ok + d.bad} requests, ${d.bad} refused or failed`}>
                <div className={`rounded-t-[4px] ${d.ok + d.bad > 0 ? "bg-accent group-hover:bg-accent-deep" : "bg-line"}`} style={{ height: d.ok + d.bad > 0 ? `${((d.ok + d.bad) / most) * 100}%` : 2 }} />
              </div>
            ))}
          </div>
          <div className="nums -mt-3 flex justify-between text-[12px] text-muted" aria-hidden="true"><span>{days[0] ? new Date(`${days[0].day}T12:00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : ""}</span><span>Today</span></div>
          <div className="overflow-x-auto">
            <table className="nums w-full min-w-[520px] text-left text-[13px]">
              <thead><tr className="text-muted"><th scope="col" className="py-1.5 font-medium">When</th><th scope="col" className="font-medium">Request</th><th scope="col" className="font-medium">Key</th><th scope="col" className="text-right font-medium">Answer</th><th scope="col" className="text-right font-medium">Took</th></tr></thead>
              <tbody>{(usage.data?.latest ?? []).slice(0, 15).map((l) => (
                <tr key={l.id} className="border-t border-line"><td className="py-1.5 text-muted">{new Date(l.at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</td><td className="font-mono">{l.method} {l.path}</td><td className="text-muted">{l.key ?? "gone"}</td><td className={`text-right ${l.status >= 400 ? "text-red-deep" : ""}`}>{l.status}</td><td className="text-right text-muted">{l.tookMs} ms</td></tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      )}
    </Section>
  );
}

function Reference({ origin }: { origin: string }) {
  const base = `${origin}/api/v1`;
  return (
    <Section id="reference" title="How to call it" lead="JSON in, JSON out. Every answer is { success, data } or { success: false, code, error }.">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
        <div><h3 className="mb-2 font-medium">Make a picture</h3><Code>{`curl ${base}/jobs \\\n  -H "Authorization: Bearer uci_test_..." \\\n  -H "Content-Type: application/json" \\\n  -d '{"kind":"image","quality":"standard","aspect":"4:5","prompt":"A brass lamp on a dark table","idempotencyKey":"lamp-001"}'`}</Code></div>
        <div><h3 className="mb-2 font-medium">Run a workflow</h3><Code>{`curl ${base}/workflows/WORKFLOW_ID/run \\\n  -H "Authorization: Bearer uci_live_..." -H "Content-Type: application/json" \\\n  -d '{"budget":40,"inputs":{"website":{"text":"yourshop.com/new-candle"}}}'`}</Code></div>
        <div>
          <h3 className="mb-2 font-medium">Main addresses</h3>
          <dl className="grid gap-x-6 gap-y-1.5 font-mono text-[13px] sm:grid-cols-[auto_1fr]">
            {[["POST /estimate", "price before making"], ["POST /jobs, GET /jobs/:id", "make and check pictures, videos, 3D"], ["GET /assets?q=", "search the library"], ["GET /assets/:id/file", "download a file"], ["GET /workflows, POST /workflows/:id/run", "run saved workflows"], ["POST /agents/:id/run", "give an agent a task"], ["GET /runs/:id, POST /runs/:id/answer", "follow a run, say yes or no"], ["GET /projects", "projects"]].map(([a, b]) => <div key={a} className="contents"><dt>{a}</dt><dd className="mb-1 font-sans text-muted sm:mb-0">{b}</dd></div>)}
          </dl>
        </div>
        <div><h3 className="mb-2 font-medium">Checking a message from us</h3><p className="mb-2 text-sm text-muted">Each message has X-UCI-Timestamp and X-UCI-Signature. Work out the same signature and compare. Refuse anything older than five minutes.</p>
          <Code>{`const expected = "v1=" + crypto.createHmac("sha256", SECRET)\n  .update(timestamp + "." + rawBody).digest("hex");\nconst ok = crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));`}</Code></div>
        <p className="text-sm text-muted">Limits: 120 requests a minute for each key. People, payments, keys and these settings can only be changed by someone signed in.</p>
      </div>
    </Section>
  );
}
