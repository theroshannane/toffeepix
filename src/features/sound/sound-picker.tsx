"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import Link from "next/link";
import { useRef, type ReactNode } from "react";
import { api, problem, type Asset } from "@/client/api";
import { refreshWork, useAssets } from "@/client/hooks";
import { Dialog, Spinner, useSay } from "@/components/ui";
import { Waveform } from "./waveform";

interface Props { title: string; onPick: (asset: Asset) => void; onClose: () => void; busy?: boolean; children?: ReactNode }

/** Choose a sound: from the library, or an MP3 or WAV from this device. */
export function SoundPicker({ title, onPick, onClose, busy, children }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const client = useQueryClient();
  const say = useSay();
  const { data, isPending } = useAssets("&kind=audio");
  const upload = useMutation({
    mutationFn: (file: File) => { const form = new FormData(); form.set("file", file); return api<Asset>("/assets", { form }); },
    onSuccess: (asset) => { refreshWork(client); if (asset.kind === "audio") onPick(asset); else say("That is not a sound", "bad"); }, onError: (e) => say(problem(e), "bad"),
  });
  return (
    <Dialog open onClose={onClose} title={title}>
      {children}
      {isPending ? <Spinner /> : data && data.length > 0 ? (
        <ul className="flex flex-col gap-2">{data.map((a) => (
          <li key={a.id} className="rounded-2xl border border-line p-3.5">
            <div className="mb-2 flex items-center gap-3"><span className="min-w-0 flex-1 truncate text-sm font-medium">{a.title}</span><button type="button" disabled={busy} onClick={() => onPick(a)} className="btn btn-primary btn-small">Use this<span className="sr-only">: {a.title}</span></button></div>
            <Waveform id={a.id} title={a.title} peaks={a.peaks} durationMs={a.durationMs} />
          </li>
        ))}</ul>
      ) : <p className="text-muted">No sounds yet. <Link href="/sound" className="font-medium text-accent-deep underline underline-offset-4">Make one</Link>, or upload one below.</p>}
      <input ref={input} type="file" accept="audio/mpeg,audio/wav,.mp3,.wav" className="sr-only" tabIndex={-1} aria-label="Upload a sound" onChange={(e) => { const file = e.target.files?.[0]; if (file) upload.mutate(file); e.target.value = ""; }} />
      <button type="button" onClick={() => input.current?.click()} disabled={upload.isPending} className="btn btn-plain mt-4 w-full">{upload.isPending ? <Spinner label="Uploading" /> : <Upload size={18} />}Upload an MP3 or WAV</button>
      <p className="mt-1.5 text-[13px] text-muted">Only upload sounds you have the right to use.</p>
    </Dialog>
  );
}
