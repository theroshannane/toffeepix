"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AudioLines, Check, Copy, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api, problem, type Asset, type ShareLink, type Verdict } from "@/client/api";
import { useShares } from "@/client/hooks";
import { Dialog, Field, Spinner, useSay } from "@/components/ui";

const SAID: Record<Verdict, { word: string; tone: string }> = {
  yes: { word: "approved", tone: "bg-green-wash text-green-deep" },
  change: { word: "wants a change", tone: "bg-red-wash text-red-deep" },
  comment: { word: "commented", tone: "bg-paper text-soft" },
};

/** Thumbnail for picking what to share. */
function Thumb({ asset }: { asset: Asset }) {
  /* eslint-disable-next-line @next/next/no-img-element */
  if (asset.kind === "image" || asset.hasPoster) return <img src={`/api/v1/assets/${asset.id}/file?w=320`} alt="" className="h-full w-full object-cover" />;
  return <span className="grid h-full w-full place-items-center bg-violet-wash text-violet-deep"><AudioLines size={22} aria-hidden="true" /></span>;
}

/** Sends chosen files from a project to a client, who can approve or ask for changes without an account. */
export function ShareReview({ projectId, assets }: { projectId: string; assets: Asset[] }) {
  const say = useSay();
  const client = useQueryClient();
  const shares = useShares(projectId);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [note, setNote] = useState("");
  const [mayDownload, setMayDownload] = useState(false);
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const shareable = assets.filter((a) => a.kind !== "model");
  const make = useMutation({
    mutationFn: () => api<{ link: string }>(`/projects/${projectId}/shares`, { json: { assetIds: [...picked], note: note.trim(), mayDownload, days: 14 } }),
    onSuccess: (r) => { setLink(r.link); void client.invalidateQueries({ queryKey: ["shares", projectId] }); }, onError: (e) => say(problem(e), "bad"),
  });
  const close = useMutation({ mutationFn: (id: string) => api(`/shares/${id}`, { method: "DELETE" }), onSuccess: () => void client.invalidateQueries({ queryKey: ["shares", projectId] }) });
  const begin = () => { setPicked(new Set(shareable.filter((a) => a.approved).map((a) => a.id))); setLink(""); setCopied(false); setNote(""); setOpen(true); };
  const flip = (id: string) => setPicked((now) => { const next = new Set(now); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const submit = (e: FormEvent) => { e.preventDefault(); make.mutate(); };
  const copy = () => void navigator.clipboard.writeText(link).then(() => setCopied(true), () => say("Copy the link by hand", "bad"));
  const live = (shares.data ?? []).filter((s) => !s.closed && new Date(s.expiresAt) > new Date());
  return (
    <>
      <button type="button" className="btn btn-plain" onClick={begin} disabled={shareable.length === 0}><Send size={17} />Send for review</button>
      {live.length > 0 && <Answers shares={live} assets={assets} onClose={(id) => close.mutate(id)} />}
      <Dialog open={open} onClose={() => setOpen(false)} title="Send for review" wide>
        {link ? (
          <div className="grid gap-4">
            <p className="text-muted">Anyone with this link can see these {picked.size} files and approve them or ask for changes. It works for two weeks, and you can close it at any time.</p>
            <div className="flex flex-wrap gap-2">
              <input readOnly value={link} aria-label="Review link" className="input min-w-0 flex-1 bg-paper font-mono text-[13px]" onFocus={(e) => e.target.select()} />
              <button type="button" className="btn btn-primary" onClick={copy}>{copied ? <Check size={17} /> : <Copy size={17} />}{copied ? "Copied" : "Copy"}</button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="grid gap-5">
            <fieldset className="min-w-0"><legend className="mb-2 text-sm font-medium">Files to show <span className="font-normal text-muted">{picked.size} chosen</span></legend>
              <ul className="grid max-h-[42vh] grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-5">
                {shareable.map((a) => (
                  <li key={a.id}>
                    <label className={`relative block aspect-square cursor-pointer overflow-hidden rounded-2xl border-2 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${picked.has(a.id) ? "border-accent" : "border-transparent"}`}>
                      <input type="checkbox" className="sr-only" checked={picked.has(a.id)} onChange={() => flip(a.id)} aria-label={a.title} />
                      <Thumb asset={a} />
                      {picked.has(a.id) && <span className="absolute top-1.5 right-1.5 grid h-6 w-6 place-items-center rounded-full bg-accent text-canvas"><Check size={14} aria-hidden="true" /></span>}
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
            <Field label="A note for them (optional)">{(ids) => <textarea {...ids} className="input" rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="First round of the launch posts. Tell us what to change." />}</Field>
            <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={mayDownload} onChange={(e) => setMayDownload(e.target.checked)} className="h-5 w-5 accent-accent" />Let them download the files</label>
            <button type="submit" className="btn btn-primary" disabled={picked.size === 0 || make.isPending}>{make.isPending && <Spinner label="Making the link" />}Make the link</button>
          </form>
        )}
      </Dialog>
    </>
  );
}

function Answers({ shares, assets, onClose }: { shares: ShareLink[]; assets: Asset[]; onClose: (id: string) => void }) {
  const titleOf = (id: string) => assets.find((a) => a.id === id)?.title ?? "A file";
  return (
    <section aria-label="What clients said" className="mt-6 grid w-full gap-3">
      {shares.map((s) => (
        <div key={s.id} className="rounded-3xl border border-line bg-surface p-4">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium">Sent {new Date(s.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>
            <span className="text-muted">{s.assetIds.length} files, {s.answers.filter((a) => a.verdict === "yes").length} approved</span>
            <button type="button" className="btn btn-quiet btn-small ml-auto" onClick={() => onClose(s.id)}>Close the link</button>
          </div>
          {s.answers.length === 0 ? <p className="text-sm text-muted">No answers yet.</p> : (
            <ul className="grid gap-1.5">
              {s.answers.slice(0, 8).map((a) => (
                <li key={a.id} className="flex flex-wrap items-baseline gap-x-2 text-sm">
                  <span className="font-medium">{a.who}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[12px] ${SAID[a.verdict].tone}`}>{SAID[a.verdict].word}</span>
                  <span className="text-muted">{titleOf(a.assetId)}</span>
                  {a.text && <span className="basis-full text-soft">{a.text}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </section>
  );
}
