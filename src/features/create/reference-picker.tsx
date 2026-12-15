"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { api, fileUrl, problem, type Asset } from "@/client/api";
import { refreshWork, useAssets } from "@/client/hooks";
import { Dialog, Spinner, useSay } from "@/components/ui";

interface Props { ids: string[]; max: number; onChange: (ids: string[]) => void; hint: string }

/** Pictures to work from: upload one, or take one from the library. */
export function ReferencePicker({ ids, max, onChange, hint }: Props) {
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const client = useQueryClient();
  const say = useSay();
  const { data: library } = useAssets("&kind=image");
  const upload = useMutation({
    mutationFn: (file: File) => { const form = new FormData(); form.set("file", file); return api<Asset>("/assets", { form }); },
    onSuccess: (asset) => {
      refreshWork(client);
      if (asset.kind !== "image") return say("That is not a picture", "bad");
      if (asset.copyOf) say(`You already have one like this: ${asset.copyOf.title}`);
      onChange([...ids, asset.id].slice(-max));
      setOpen(false);
    }, onError: (e) => say(problem(e), "bad"),
  });
  const toggle = (id: string) => { if (ids.includes(id)) onChange(ids.filter((x) => x !== id)); else { onChange([...ids, id].slice(-max)); if (ids.length + 1 >= max) setOpen(false); } };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {ids.map((id, i) => (
          <span key={id} className="relative size-14 overflow-hidden rounded-xl bg-paper">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={fileUrl(id, 320)} alt={`Reference ${i + 1}`} className="size-full object-cover" />
            <button type="button" onClick={() => onChange(ids.filter((x) => x !== id))} aria-label={`Remove reference ${i + 1}`} className="absolute top-0.5 right-0.5 grid size-6 place-items-center rounded-full bg-ink/75 text-canvas hover:bg-ink"><X size={14} /></button>
          </span>
        ))}
        {ids.length < max && <button type="button" onClick={() => setOpen(true)} className="btn btn-plain btn-small"><ImagePlus size={17} />{ids.length === 0 ? "Add a picture" : "Add another"}</button>}
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} title="Start from a picture">
        <p className="-mt-2 mb-4 text-sm text-muted">{hint}</p>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label="Upload a picture" onChange={(e) => { const file = e.target.files?.[0]; if (file) upload.mutate(file); e.target.value = ""; }} />
        <button type="button" onClick={() => input.current?.click()} disabled={upload.isPending} className="btn btn-primary w-full">{upload.isPending ? <Spinner label="Uploading" /> : <Upload size={18} />}Upload from this device</button>
        <p className="mt-1.5 text-[13px] text-muted">JPG, PNG or WebP, up to 20 MB</p>
        {library && library.length > 0 && (
          <><h3 className="mt-6 mb-2 text-sm">From your library</h3>
            <div className="grid grid-cols-4 gap-2">{library.slice(0, 24).map((a) => (
              <button key={a.id} type="button" onClick={() => toggle(a.id)} aria-pressed={ids.includes(a.id)} aria-label={a.title} className="aspect-square overflow-hidden rounded-xl bg-paper aria-pressed:ring-3 aria-pressed:ring-accent">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={fileUrl(a.id, 320)} alt="" loading="lazy" className="size-full object-cover" />
              </button>
            ))}</div></>
        )}
      </Dialog>
    </div>
  );
}
