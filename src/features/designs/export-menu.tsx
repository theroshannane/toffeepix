"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FileImage, FileText, Images, Library } from "lucide-react";
import { useState } from "react";
import { api, problem, type DesignDetail } from "@/client/api";
import { refreshWork } from "@/client/hooks";
import { Dialog, Spinner, useSay } from "@/components/ui";
import type { DesignSet, Page } from "@/lib/design";
import { pageBlob, pagesPdf, pagesZip, safeName, saveFile } from "./export";

type Way = "page" | "zip" | "pdf" | "library";

export function ExportMenu({ design, content, page, onClose }: { design: DesignDetail; content: DesignSet; page: Page; onClose: () => void }) {
  const say = useSay();
  const client = useQueryClient();
  const [way, setWay] = useState<Way | null>(null);
  const { pages, style } = content;
  const sheet = { pages, style, jobs: design.jobs, title: design.title };
  const name = safeName(design.title);
  const run = useMutation({
    mutationFn: async (as: Way) => {
      setWay(as);
      if (as === "page") return saveFile(await pageBlob(page, style, design.jobs, "image/png"), `${name} ${safeName(page.name)}.png`);
      if (as === "zip") return saveFile(await pagesZip(sheet), `${name}.zip`);
      if (as === "pdf") return saveFile(await pagesPdf(sheet), `${name}.pdf`);
      for (const [i, p] of pages.entries()) {
        const form = new FormData();
        form.set("file", new File([await pageBlob(p, style, design.jobs, "image/png")], `${design.title} ${i + 1}.png`, { type: "image/png" }));
        if (design.projectId) form.set("projectId", design.projectId);
        await api("/assets", { form });
      }
      refreshWork(client);
    },
    onSuccess: (_, as) => { if (as === "library") say(`${pages.length} ${pages.length === 1 ? "picture" : "pictures"} saved to your library`); onClose(); },
    onError: (e) => say(problem(e), "bad"),
  });
  const options: { way: Way; icon: typeof Images; title: string; note: string }[] = [
    { way: "page", icon: FileImage, title: "This page", note: "One PNG at full size" },
    ...(pages.length > 1 ? [{ way: "zip" as const, icon: Images, title: `All ${pages.length} pages`, note: "PNG files in a zip" }] : []),
    { way: "pdf", icon: FileText, title: "PDF", note: "For print, slides or email" },
    { way: "library", icon: Library, title: "Save to the library", note: "So a client can approve it, or a film can use it" },
  ];
  return (
    <Dialog open onClose={onClose} title="Download">
      <ul className="flex flex-col gap-2">{options.map(({ way: id, icon: Icon, title, note }) => (
        <li key={id}><button type="button" onClick={() => run.mutate(id)} disabled={run.isPending} className="flex w-full items-center gap-4 rounded-2xl border border-line px-4 py-3.5 text-left transition-colors hover:border-accent hover:bg-accent-wash disabled:opacity-60"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-wash text-accent-deep">{run.isPending && way === id ? <Spinner label="Working" /> : <Icon size={21} />}</span><span><span className="block font-medium">{title}</span><span className="block text-sm text-muted">{note}</span></span></button></li>
      ))}</ul>
    </Dialog>
  );
}
