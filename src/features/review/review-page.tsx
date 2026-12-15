"use client";

import { Check, Download, MessageSquare, PenLine } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Wordmark } from "@/components/logo";
import { Problem, Spinner } from "@/components/ui";

type Verdict = "yes" | "change" | "comment";
interface File { id: string; kind: "image" | "video" | "audio" | "model"; title: string; mime: string; width: number | null; height: number | null; hasPoster: boolean; url: string }
interface Answer { assetId: string; who: string; verdict: Verdict; text: string; createdAt: string }
interface Review { project: string; client: string; note: string; mayDownload: boolean; expiresAt: string; files: File[]; answers: Answer[] }

const NAME_KEY = "uci-review-name";
const SAID: Record<Verdict, string> = { yes: "Approved", change: "Asked for a change", comment: "Commented" };

async function send<T>(path: string, json?: unknown): Promise<T> {
  const res = await fetch(`/api/v1${path}`, json === undefined ? undefined : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(json) });
  const parsed = (await res.json().catch(() => ({}))) as { data?: T; error?: string };
  if (!res.ok) throw new Error(parsed.error ?? "That did not work. Try again.");
  return parsed.data as T;
}

/** What a client sees from a review link. No account, and nothing but the files that were shared. */
export function ReviewPage({ token }: { token: string }) {
  const [review, setReview] = useState<Review | null>(null);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const load = useCallback(() => send<Review>(`/review/${token}`).then(setReview, (e: Error) => setError(e.message)), [token]);
  useEffect(() => { void load(); setName(localStorage.getItem(NAME_KEY) ?? ""); }, [load]);
  const keepName = (value: string) => { setName(value); localStorage.setItem(NAME_KEY, value); };

  if (error && !review) return <Frame><div className="mx-auto max-w-lg py-24"><h1 className="mb-3 text-3xl">This link is closed</h1><p className="text-muted">{error}</p></div></Frame>;
  if (!review) return <Frame><div className="grid place-items-center py-32"><Spinner label="Opening" /></div></Frame>;
  const yes = new Set(review.answers.filter((a) => a.verdict === "yes").map((a) => a.assetId));
  return (
    <Frame>
      <header className="mx-auto max-w-3xl pt-10 pb-8 sm:pt-16">
        <p className="mb-3 text-sm font-medium tracking-wide text-muted uppercase">{review.client ? `For ${review.client}` : "For review"}</p>
        <h1 className="text-[34px] leading-tight sm:text-[48px]">{review.project}</h1>
        {review.note && <p className="mt-5 border-l-2 border-accent pl-4 text-lg whitespace-pre-line text-soft">{review.note}</p>}
        <div className="mt-8 flex flex-wrap items-end gap-4 rounded-3xl bg-paper p-4">
          <label className="grid min-w-[220px] flex-1 gap-1.5 text-sm font-medium">Your name, so the team knows who said what
            <input className="input bg-surface" maxLength={80} value={name} onChange={(e) => keepName(e.target.value)} placeholder="Priya from Acme" autoComplete="name" />
          </label>
          <p className="nums pb-3 text-sm text-muted">{yes.size} of {review.files.length} approved</p>
        </div>
      </header>
      <ol className="mx-auto grid max-w-3xl gap-14 pb-24">
        {review.files.map((file, i) => <Item key={file.id} n={i + 1} file={file} token={token} name={name} mayDownload={review.mayDownload} answers={review.answers.filter((a) => a.assetId === file.id)} onSaid={load} />)}
      </ol>
      <footer className="border-t border-line py-8 text-center text-[13px] text-muted">This link works until {new Date(review.expiresAt).toLocaleDateString(undefined, { day: "numeric", month: "long" })}.</footer>
    </Frame>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-surface px-4 sm:px-8"><div className="mx-auto flex h-16 max-w-3xl items-center"><Wordmark /></div><main>{children}</main></div>;
}

function Preview({ file }: { file: File }) {
  /* eslint-disable @next/next/no-img-element */
  const box = file.width && file.height ? { aspectRatio: `${file.width} / ${file.height}` } : undefined;
  if (file.kind === "image") return <div className="light-table grid place-items-center rounded-3xl p-3 sm:p-5"><img src={`${file.url}?w=1200`} alt={file.title} width={file.width ?? undefined} height={file.height ?? undefined} className="max-h-[72vh] w-auto max-w-full rounded-2xl object-contain shadow-lift" style={box} /></div>;
  if (file.kind === "video") return <div className="grid place-items-center rounded-3xl bg-ink p-2"><video src={file.url} poster={file.hasPoster ? `${file.url}?w=1200` : undefined} controls playsInline preload="metadata" className="max-h-[72vh] w-auto max-w-full rounded-2xl" style={box} /></div>;
  if (file.kind === "audio") return <div className="rounded-3xl bg-violet-wash p-6"><audio src={file.url} controls preload="metadata" className="w-full" /></div>;
  return <div className="grid aspect-video place-items-center rounded-3xl bg-paper text-muted">A 3D file. Download it to look at it.</div>;
  /* eslint-enable @next/next/no-img-element */
}

function Item({ n, file, token, name, mayDownload, answers, onSaid }: { n: number; file: File; token: string; name: string; mayDownload: boolean; answers: Answer[]; onSaid: () => Promise<void> }) {
  const [mode, setMode] = useState<Verdict | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const approved = answers.some((a) => a.verdict === "yes");
  const say = async (verdict: Verdict, words = "") => {
    if (!name.trim()) { setError("Put your name at the top first."); return; }
    setBusy(true);
    setError("");
    try {
      await send(`/review/${token}/answers`, { who: name.trim(), assetId: file.id, verdict, text: words });
      setMode(null);
      setText("");
      await onSaid();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const submit = (e: FormEvent) => { e.preventDefault(); if (mode) void say(mode, text.trim()); };
  return (
    <li className="grid gap-4">
      <div className="flex items-baseline gap-3"><span className="nums text-sm text-muted">{String(n).padStart(2, "0")}</span><h2 className="min-w-0 flex-1 truncate text-xl">{file.title}</h2>{approved && <span className="flex items-center gap-1 rounded-full bg-green-wash px-3 py-1 text-[13px] font-medium text-green-deep"><Check size={15} aria-hidden="true" />Approved</span>}</div>
      <Preview file={file} />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy} onClick={() => void say("yes")} className="btn min-h-[46px] bg-green text-canvas hover:bg-green-deep"><Check size={18} />Approve</button>
        <button type="button" disabled={busy} onClick={() => setMode(mode === "change" ? null : "change")} aria-expanded={mode === "change"} className="btn btn-plain"><PenLine size={17} />Ask for a change</button>
        <button type="button" disabled={busy} onClick={() => setMode(mode === "comment" ? null : "comment")} aria-expanded={mode === "comment"} className="btn btn-quiet"><MessageSquare size={17} />Comment</button>
        {mayDownload && <a href={`${file.url}?download=1`} className="btn btn-quiet ml-auto"><Download size={17} />Download</a>}
      </div>
      {mode && (
        <form onSubmit={submit} className="grid gap-3 rounded-3xl border border-line p-4">
          <label className="grid gap-1.5 text-sm font-medium">{mode === "change" ? "What should change?" : "Your comment"}
            <textarea className="input" rows={3} maxLength={2000} required minLength={2} value={text} onChange={(e) => setText(e.target.value)} placeholder={mode === "change" ? "Warmer light, and the logo a little bigger" : ""} />
          </label>
          <div><button type="submit" className="btn btn-primary" disabled={busy || text.trim().length < 2}>{busy && <Spinner label="Sending" />}Send</button></div>
        </form>
      )}
      {error && <Problem>{error}</Problem>}
      {answers.length > 0 && (
        <ul className="grid gap-2 border-l border-line pl-4">
          {answers.map((a, i) => <li key={i} className="text-sm"><span className="font-medium">{a.who}</span> <span className="text-muted">{SAID[a.verdict].toLowerCase()}</span>{a.text && <p className="mt-0.5 whitespace-pre-line text-soft">{a.text}</p>}</li>)}
        </ul>
      )}
    </li>
  );
}
