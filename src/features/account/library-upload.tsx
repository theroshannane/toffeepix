"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { useRef } from "react";
import { api, problem, type Asset } from "@/client/api";
import { refreshWork } from "@/client/hooks";
import { Spinner, useSay } from "@/components/ui";

const ACCEPT = "image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm,.mov,audio/mpeg,audio/wav,.mp3,.wav";

/** Adds pictures, videos and sounds from this device to the library, where every edit tool can open them. */
export function LibraryUpload({ onDone }: { onDone: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const client = useQueryClient();
  const say = useSay();
  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      const added: Asset[] = [];
      for (const file of files) {
        const form = new FormData();
        form.set("file", file);
        added.push(await api<Asset>("/assets", { form }));
      }
      return added;
    },
    onSuccess: (added) => {
      refreshWork(client);
      say(added.length === 1 ? "Uploaded. Open it to edit or use it." : `${added.length} files uploaded. Open one to edit or use it.`);
      onDone();
    },
    onError: (e) => { refreshWork(client); say(problem(e), "bad"); },
  });
  return (
    <div className="flex flex-col items-end gap-1">
      <input ref={input} type="file" multiple accept={ACCEPT} className="sr-only" tabIndex={-1} aria-label="Upload pictures, videos or sounds" onChange={(e) => { const files = [...(e.target.files ?? [])]; if (files.length > 0) upload.mutate(files); e.target.value = ""; }} />
      <button type="button" onClick={() => input.current?.click()} disabled={upload.isPending} className="btn btn-primary">
        {upload.isPending ? <Spinner label="Uploading" /> : <Upload size={18} aria-hidden="true" />}{upload.isPending ? "Uploading and checking" : "Upload"}
      </button>
      <p className="text-[13px] text-muted">Pictures, videos up to 80 MB, MP3 or WAV</p>
    </div>
  );
}
