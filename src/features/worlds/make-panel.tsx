"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Box, Camera, Clapperboard, History } from "lucide-react";
import { useRef, useState } from "react";
import { api, fileUrl, problem, type Asset, type EditPrice, type WorldDetail } from "@/client/api";
import { refreshWork, useMe } from "@/client/hooks";
import { Choice, Dialog, Field, Problem, Spinner, Ticket, useSay } from "@/components/ui";
import type { WorldEdits } from "./use-world";
import type { WorldHandle } from "./world-stage";
import { NotEnoughCredits } from "@/features/account/not-enough-credits";

interface Props { id: string; title: string; edits: WorldEdits; versions: WorldDetail["versions"]; stage: () => WorldHandle | null; onDone: () => void }

const upload = (blob: Blob, name: string): Promise<Asset> => { const form = new FormData(); form.set("file", new File([blob], name, { type: blob.type })); return api<Asset>("/assets", { form }); };

/** What was just taken, and the price of making it look real. */
function MakeReal({ id, asset, onClose, onDone }: { id: string; asset: Asset; onClose: () => void; onDone: () => void }) {
  const client = useQueryClient();
  const say = useSay();
  const { data: me } = useMe();
  const [extra, setExtra] = useState("");
  const attempt = useRef<string | null>(null);
  const isFilm = asset.kind === "video";
  const price = useQuery({ queryKey: ["real-price", id, asset.id, me?.balance], queryFn: () => api<EditPrice>(`/worlds/${id}/real/price`, { json: { assetId: asset.id } }), retry: false });
  const make = useMutation({ mutationFn: () => { attempt.current ??= crypto.randomUUID(); return api(`/worlds/${id}/real`, { json: { assetId: asset.id, extra, idempotencyKey: attempt.current } }); }, onSuccess: () => { refreshWork(client); say("Making it real"); onDone(); onClose(); } });
  const cost = price.data;
  return (
    <Dialog open onClose={onClose} title={isFilm ? "Your camera move" : "Your picture"}>
      <div className="light-table mb-4 overflow-hidden rounded-2xl">{isFilm
        ? <video src={fileUrl(asset.id)} controls loop muted playsInline className="block w-full" aria-label="The camera move" />
        // eslint-disable-next-line @next/next/no-img-element
        : <img src={fileUrl(asset.id, 1200)} alt="The view you took" className="block w-full" />}</div>
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (cost?.enough) make.mutate(); }}>
        <p className="text-sm text-muted">It is in your library now. It can also be remade as a real-looking {isFilm ? "film" : "photograph"}, with everything in the same place.</p>
        <Field label="Anything to add?">{(ids) => <input {...ids} className="input" maxLength={500} value={extra} onChange={(e) => { attempt.current = null; setExtra(e.target.value); }} placeholder="Wet stone, warm lamps in the windows" />}</Field>
        {price.isError ? <Problem>{problem(price.error)}</Problem> : <Ticket credits={cost?.credits ?? null} label={cost?.model ?? "Working out the price"} note={!cost ? "One moment" : cost.enough ? `Leaves you ${cost.balance - cost.credits} of ${cost.balance}` : `You have ${cost.balance}`} />}
        {make.isError && <Problem>{problem(make.error)}</Problem>}
        <div className="flex gap-2">{cost && !cost.enough ? <NotEnoughCredits need={cost.credits} have={cost.balance} hint={false} className="btn btn-primary flex-1" /> : <button type="submit" disabled={!cost || make.isPending} className="btn btn-primary flex-1">{make.isPending && <Spinner label="Starting" />}Make it real</button>}<button type="button" onClick={onClose} className="btn btn-plain">Keep it plain</button></div>
      </form>
    </Dialog>
  );
}

export function MakePanel({ id, title, edits, versions, stage, onDone }: Props) {
  const client = useQueryClient();
  const say = useSay();
  const [seconds, setSeconds] = useState("5");
  const [progress, setProgress] = useState<number | null>(null);
  const [taken, setTaken] = useState<Asset | null>(null);
  const bad = (e: unknown) => say(problem(e), "bad");
  const got = (asset: Asset) => { refreshWork(client); setTaken(asset); };

  const picture = useMutation({ mutationFn: async () => { const blob = await stage()?.picture(); if (!blob) throw new Error("The picture could not be taken."); await edits.save(); return upload(blob, `${title}.png`); }, onSuccess: got, onError: bad });
  const film = useMutation({
    mutationFn: async () => { const handle = stage(); if (!handle) throw new Error("The 3D view is not open."); await edits.save(); const blob = await handle.film(edits.world.views, Number(seconds), setProgress); setProgress(null); return upload(blob, `${title}.webm`); },
    onSuccess: got, onError: bad, onSettled: () => setProgress(null),
  });
  const file = useMutation({ mutationFn: async () => { const blob = await stage()?.file(); if (!blob) throw new Error("Nothing to save."); const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = `${title.replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "world"}.glb`; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 10_000); }, onError: bad });
  const keep = useMutation({ mutationFn: async () => { await edits.save(); return api<WorldDetail>(`/worlds/${id}/versions`, { json: { label: new Date().toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) } }); }, onSuccess: (d) => { client.setQueryData(["world", id], d); say("Version saved"); }, onError: bad });
  const restore = useMutation({ mutationFn: async (versionId: string) => { await edits.save(); return api<WorldDetail>(`/worlds/${id}/restore`, { json: { versionId } }); }, onSuccess: (d) => { client.setQueryData(["world", id], d); edits.replace(d.content); say("Gone back. What you had is saved as a version."); }, onError: bad });
  const busy = picture.isPending || film.isPending;
  const many = edits.world.views.length > 1;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2"><button type="button" onClick={() => picture.mutate()} disabled={busy} className="btn btn-primary">{picture.isPending ? <Spinner label="Taking it" /> : <Camera size={18} />}Take a picture</button><p className="text-[13px] text-muted">Of what you see now.</p></div>
      <div className="flex flex-col gap-3 border-t border-line pt-5">
        <Choice label="Film" value={seconds} onChange={setSeconds} options={["5", "10", "15"].map((s) => ({ value: s, label: `${s} s` }))} />
        <button type="button" onClick={() => film.mutate()} disabled={busy} className="btn btn-plain">{film.isPending ? <Spinner label="Filming" /> : <Clapperboard size={18} />}{progress !== null ? `Filming, ${Math.round(progress * 100)}%` : film.isPending ? "Saving" : "Record the move"}</button>
        <p className="text-[13px] text-muted">{many ? `Moves through your ${edits.world.views.length} views.` : "Circles the middle. Save two or more views to plan a move."} Keep this tab in front while it records.</p>
      </div>
      <div className="flex flex-col items-start gap-1 border-t border-line pt-5">
        <button type="button" onClick={() => file.mutate()} disabled={file.isPending || edits.world.things.length === 0} className="btn btn-quiet btn-small -ml-3"><Box size={17} />Download as a 3D file</button>
        <button type="button" onClick={() => keep.mutate()} disabled={keep.isPending} className="btn btn-quiet btn-small -ml-3"><History size={17} />Save a version</button>
        {versions.length > 0 && <ul className="mt-1 w-full">{versions.map((v) => <li key={v.id} className="flex items-center gap-2 text-sm"><span className="min-w-0 flex-1 truncate">{v.label}</span><button type="button" onClick={() => restore.mutate(v.id)} disabled={restore.isPending} className="btn btn-quiet btn-small">Go back</button></li>)}</ul>}
      </div>
      {taken && <MakeReal id={id} asset={taken} onClose={() => setTaken(null)} onDone={onDone} />}
    </div>
  );
}
