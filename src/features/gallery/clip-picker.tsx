"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Film, Upload } from "lucide-react";
import { useRef } from "react";
import { api, fileUrl, problem, type Asset } from "@/client/api";
import { refreshWork, useAssets } from "@/client/hooks";
import { Dialog, Spinner, useSay } from "@/components/ui";

/** Choose a video: from the library, or from this device. */
export function ClipPicker({ title, note, onPick, onClose }: { title: string; note: string; onPick: (asset: Asset) => void; onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const client = useQueryClient();
  const say = useSay();
  const { data } = useAssets("&kind=video");
  const upload = useMutation({
    mutationFn: (file: File) => { const form = new FormData(); form.set("file", file); return api<Asset>("/assets", { form }); },
    onSuccess: (asset) => { refreshWork(client); if (asset.kind === "video") onPick(asset); else say("That is not a video", "bad"); }, onError: (e) => say(problem(e), "bad"),
  });
  return (
    <Dialog open onClose={onClose} title={title}>
      <p className="-mt-2 mb-4 text-sm text-muted">{note}</p>
      <input ref={input} type="file" accept="video/mp4,video/quicktime,video/webm,.mov" className="sr-only" tabIndex={-1} aria-label="Upload a video" onChange={(e) => { const file = e.target.files?.[0]; if (file) upload.mutate(file); e.target.value = ""; }} />
      <button type="button" onClick={() => input.current?.click()} disabled={upload.isPending} className="btn btn-primary w-full">{upload.isPending ? <Spinner label="Uploading" /> : <Upload size={18} />}{upload.isPending ? "Uploading and checking" : "Upload from this device"}</button>
      <p className="mt-1.5 text-[13px] text-muted">MP4, MOV or WebM, under a minute and 80 MB</p>
      {data && data.length > 0 && (
        <><h3 className="mt-6 mb-2 text-sm">From your library</h3>
          <ul className="grid grid-cols-2 gap-3">{data.slice(0, 30).map((a) => (
            <li key={a.id}><button type="button" onClick={() => onPick(a)} className="group block w-full text-left">
              <span className="block aspect-video overflow-hidden rounded-xl bg-paper">{a.hasPoster
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={fileUrl(a.id, 320)} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 ease-settle group-hover:scale-[1.03]" /> : <span className="grid size-full place-items-center text-muted"><Film size={22} /></span>}</span>
              <span className="mt-1 flex gap-2 text-[13px]"><span className="min-w-0 flex-1 truncate">{a.title}</span><span className="nums text-muted">{Math.round((a.durationMs ?? 0) / 1000)} s</span></span>
            </button></li>
          ))}</ul></>
      )}
    </Dialog>
  );
}
