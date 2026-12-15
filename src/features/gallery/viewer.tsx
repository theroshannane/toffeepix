"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Box, Check, Clapperboard, Download, ImagePlus, Music, Palette, RefreshCw, SlidersHorizontal, Trash2 } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRef, useState } from "react";
import { api, fileUrl, problem, type Asset, type JobDetail } from "@/client/api";
import { refreshWork, useProjects } from "@/client/hooks";
import { Dialog, Field, Spinner, useSay } from "@/components/ui";
import { ToolForm, ToolList } from "@/features/edit/edit-panel";
import { MaskPainter, type MaskHandle } from "@/features/edit/mask-painter";
import { Waveform } from "@/features/sound/waveform";
import { SoundPicker } from "@/features/sound/sound-picker";
import { SOUND_RIGHTS } from "@/lib/sound";
import type { Tool } from "@/lib/tools";
import { createLink, inCredits } from "./frames";
import { ReviewPanel } from "./review-panel";
import { Versions } from "./versions";

// The 3D code is large, so it only comes when there is something to show.
const ObjectView = dynamic(() => import("@/features/three/object-view"), { ssr: false, loading: () => <Spinner label="Opening the 3D object" /> });

interface MediaProps { asset: Asset; className?: string; onCover?: () => void }

export function Media({ asset, className, onCover }: MediaProps) {
  if (asset.kind === "model") return <ObjectView key={asset.id} asset={asset} onCover={onCover} />;
  if (asset.kind === "audio") return <div className="w-full max-w-xl self-center rounded-3xl bg-surface p-6 shadow-lift sm:p-8"><Waveform tall id={asset.id} title={asset.title} peaks={asset.peaks} durationMs={asset.durationMs} /></div>;
  if (asset.kind === "video") return <video key={asset.id} src={fileUrl(asset.id)} poster={asset.hasPoster ? fileUrl(asset.id, 1200) : undefined} controls loop playsInline preload="metadata" className={className} aria-label={asset.title} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={fileUrl(asset.id, 1200)} alt={asset.title} className={className} />;
}

const size = (bytes: number) => (bytes > 1024 ** 2 ? `${(bytes / 1024 ** 2).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** One file, opened. Its other versions can be opened from inside. */
export function Viewer({ asset, onClose }: { asset: Asset; onClose: () => void }) {
  const [shown, setShown] = useState(asset);
  return <Opened key={shown.id} asset={shown} onOpen={setShown} onClose={onClose} />;
}

function Opened({ asset, onOpen, onClose }: { asset: Asset; onOpen: (asset: Asset) => void; onClose: () => void }) {
  const client = useQueryClient();
  const say = useSay();
  const [asking, setAsking] = useState(false);
  const [adding, setAdding] = useState(false);
  const [keepSound, setKeepSound] = useState(false);
  const [approved, setApproved] = useState(asset.approved);
  const { data: job } = useQuery({ queryKey: ["job", asset.jobId], queryFn: () => api<JobDetail>(`/jobs/${asset.jobId}`), enabled: asset.jobId !== null });
  const { data: projects } = useProjects();
  const [tool, setTool] = useState<Tool | "list" | null>(null);
  const mask = useRef<MaskHandle>(null);
  const [hasMask, setHasMask] = useState(false);

  const refresh = () => { refreshWork(client); void client.invalidateQueries({ queryKey: ["plan"] }); };
  const bad = (e: unknown) => say(problem(e), "bad");
  const save = useMutation({ mutationFn: (json: Partial<{ approved: boolean; projectId: string | null }>) => api<Asset>(`/assets/${asset.id}`, { method: "PATCH", json }), onSuccess: (saved) => { setApproved(saved.approved); refresh(); }, onError: bad });
  const remove = useMutation({ mutationFn: () => api(`/assets/${asset.id}`, { method: "DELETE" }), onSuccess: () => { refresh(); say("Deleted"); onClose(); }, onError: bad });

  const addSound = useMutation({
    mutationFn: (audio: Asset) => api(`/videos/${asset.id}/sound`, { json: { audioId: audio.id, keepSound, idempotencyKey: crypto.randomUUID() } }),
    onSuccess: () => { refresh(); say("Adding the sound. The first video stays."); onClose(); }, onError: bad,
  });

  // Something made from this file lands in the same project.
  const inProject = asset.projectId ? `&project=${asset.projectId}` : "";
  return (
    <Dialog open onClose={onClose} title={asset.title} hideTitle wide>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="light-table grid min-h-[260px] place-items-center p-4 sm:p-8">{tool !== null && tool !== "list" && tool.needs === "mask" ? <MaskPainter ref={mask} asset={asset} onChange={setHasMask} /> : <Media asset={asset} onCover={refresh} className="max-h-[72dvh] max-w-full rounded-xl shadow-lift" />}</div>
        <div className="flex flex-col gap-5 p-6 pt-14">
          {tool === "list" ? <ToolList kind={asset.kind === "video" ? "video" : "image"} assetId={asset.id} onPick={setTool} onLeave={() => setTool(null)} />
          : tool ? <ToolForm asset={asset} tool={tool} mask={mask} hasMask={hasMask} onBack={() => setTool("list")} onDone={onClose} />
          : <>
          <div className="flex gap-2">
            <button type="button" aria-pressed={approved} onClick={() => save.mutate({ approved: !approved })} disabled={save.isPending} className={`btn flex-1 ${approved ? "bg-green-wash text-green-deep" : "btn-plain"}`}><Check size={18} strokeWidth={approved ? 3 : 2} />{approved ? "Approved" : "Approve"}</button>
            <a href={`${fileUrl(asset.id)}?download=1`} className="btn btn-primary flex-1"><Download size={18} />Download</a>
          </div>
          {(asset.kind === "image" || asset.kind === "video") && <button type="button" onClick={() => setTool("list")} className="btn btn-plain"><SlidersHorizontal size={18} />Edit</button>}
          {job?.prompt && <div><h3 className="text-sm">{job.sound?.use === "voice" ? "Words" : "Prompt"}</h3><p className="mt-1 max-h-40 overflow-auto text-[14px] text-soft">{job.prompt}</p></div>}
          <dl className="nums grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[14px]">
            {job && <><dt className="text-muted">Made with</dt><dd>{job.model}</dd><dt className="text-muted">Cost</dt><dd>{inCredits(job.creditsCharged)}</dd></>}
            {asset.voice && <><dt className="text-muted">Voice</dt><dd>{asset.voice}</dd></>}
            {asset.triangles && <><dt className="text-muted">Detail</dt><dd>{asset.triangles.toLocaleString("en-US")} triangles</dd></>}
            <dt className="text-muted">Size</dt><dd>{asset.width ? `${asset.width} x ${asset.height}, ` : ""}{size(asset.bytes)}</dd>
            {asset.use && <><dt className="text-muted">Rights</dt><dd>{SOUND_RIGHTS[asset.use]}</dd></>}
          </dl>
          <div className="flex flex-col items-start gap-0.5 [&>*]:-ml-3.5">
            {job && job.modelId !== "film-cut" && <Link href={createLink(job)} onClick={onClose} className="btn btn-quiet btn-small"><RefreshCw size={17} />{job.filmId ? "Open the film" : "Make another like this"}</Link>}
            {asset.kind === "model" && <Link href={`/worlds?object=${asset.id}`} onClick={onClose} className="btn btn-quiet btn-small"><Box size={17} />Put it in a world</Link>}
            {asset.kind === "audio" && <a href={`${fileUrl(asset.id)}?as=wav`} className="btn btn-quiet btn-small"><Download size={17} />Download as WAV</a>}
            {asset.kind === "video" && <button type="button" onClick={() => setAdding(true)} className="btn btn-quiet btn-small"><Music size={17} />Add sound</button>}
            {asset.kind === "image" && <Link href={`/create?kind=image&ref=${asset.id}${inProject}`} onClick={onClose} className="btn btn-quiet btn-small"><ImagePlus size={17} />Use in a new image</Link>}
            {asset.kind === "image" && <Link href={`/create?kind=video&ref=${asset.id}${inProject}`} onClick={onClose} className="btn btn-quiet btn-small"><Clapperboard size={17} />Turn into a video</Link>}
            {asset.kind === "image" && <Link href={`/objects?ref=${asset.id}`} onClick={onClose} className="btn btn-quiet btn-small"><Box size={17} />Turn into a 3D object</Link>}
            {asset.kind === "image" && <Link href={`/looks?ref=${asset.id}`} onClick={onClose} className="btn btn-quiet btn-small"><Palette size={17} />Save its look</Link>}
          </div>
          <Versions asset={asset} onOpen={onOpen} />
          {asset.kind !== "model" && <ReviewPanel asset={asset} onChecked={refresh} />}
          <Field label="Project">{(ids) => <select {...ids} className="input" defaultValue={asset.projectId ?? ""} onChange={(e) => save.mutate({ projectId: e.target.value || null })}><option value="">No project</option>{projects?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}</Field>
          <div className="mt-auto">
            {asking ? <div className="flex items-center gap-1"><span className="flex-1 text-sm">Delete this file?</span><button type="button" onClick={() => remove.mutate()} disabled={remove.isPending} className="btn btn-danger btn-small">Delete</button><button type="button" onClick={() => setAsking(false)} className="btn btn-quiet btn-small">Keep</button></div>
              : <button type="button" onClick={() => setAsking(true)} className="btn btn-danger btn-small -ml-3.5"><Trash2 size={17} />Delete</button>}
          </div>
          </>}
        </div>
      </div>
      {adding && (
        <SoundPicker title="Add sound" busy={addSound.isPending} onPick={(audio) => addSound.mutate(audio)} onClose={() => setAdding(false)}>
          <label className="mb-4 flex w-fit cursor-pointer items-center gap-2 text-sm font-medium"><input type="checkbox" className="size-[18px] accent-accent" checked={keepSound} onChange={(e) => setKeepSound(e.target.checked)} />Keep the video&apos;s own sound too</label>
        </SoundPicker>
      )}
    </Dialog>
  );
}
