"use client";

import Link from "next/link";
import { Search, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { problem } from "@/client/api";
import { useAssets } from "@/client/hooks";
import { Choice, Empty, Problem } from "@/components/ui";
import { ContactSheet, SheetSkeleton } from "@/features/gallery/contact-sheet";
import { framesFromAssets } from "@/features/gallery/frames";
import { PageHead } from "@/features/shell/shell";
import { LibraryUpload } from "./library-upload";

const FILTERS = { all: "", images: "&kind=image", videos: "&kind=video", sounds: "&kind=audio", objects: "&kind=model", approved: "&approved=1", uploads: "&source=upload" };
type Filter = keyof typeof FILTERS;

export function LibraryView() {
  const [filter, setFilter] = useState<Filter>("all");
  const [typed, setTyped] = useState("");
  const [query, setQuery] = useState("");
  const assets = useAssets(query ? `&q=${encodeURIComponent(query)}` : FILTERS[filter]);
  const find = (e: FormEvent) => { e.preventDefault(); setQuery(typed.trim()); };
  const clear = () => { setTyped(""); setQuery(""); };
  return (
    <>
      <PageHead title="Library" action={<LibraryUpload onDone={() => { setQuery(""); setTyped(""); setFilter("uploads"); }} />} />
      <form onSubmit={find} role="search" className="relative mb-4 max-w-xl">
        <Search size={19} aria-hidden="true" className="absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
        <input aria-label="Search your library" className="input pr-28 pl-11" maxLength={200} value={typed} onChange={(e) => { setTyped(e.target.value); if (e.target.value === "") setQuery(""); }} placeholder="Find the apartment pictures at sunset" />
        <span className="absolute inset-y-0 right-1.5 flex items-center">{typed && <button type="button" onClick={clear} aria-label="Clear search" className="grid size-9 place-items-center rounded-full text-muted hover:text-ink"><X size={18} /></button>}<button type="submit" className="btn btn-quiet btn-small">Search</button></span>
      </form>
      {query ? <p className="mb-5 text-sm text-soft" aria-live="polite">{assets.isPending ? "Looking" : `${assets.data?.length ?? 0} found for "${query}"`}</p> : <div className="mb-6 max-w-2xl overflow-x-auto"><Choice<Filter> label="Show" hideLabel value={filter} onChange={setFilter} options={[{ value: "all", label: "All" }, { value: "images", label: "Images" }, { value: "videos", label: "Videos" }, { value: "sounds", label: "Sounds" }, { value: "objects", label: "3D" }, { value: "approved", label: "Approved" }, { value: "uploads", label: "Uploads" }]} /></div>}
      {assets.isError ? <Problem onRetry={() => void assets.refetch()}>{problem(assets.error)}</Problem> : assets.isPending ? <SheetSkeleton />
        : assets.data.length > 0 ? <ContactSheet key={query || filter} frames={framesFromAssets(assets.data)} />
        : query ? <p className="py-8 text-muted">Nothing like that. Try other words, or fewer.</p>
        : filter === "all" ? <Empty title="Nothing here yet" action={<Link href="/create" className="btn btn-primary">Make something</Link>}>Everything you make or upload is kept here.</Empty>
        : <p className="py-8 text-muted">{filter === "approved" ? "Approve a file to find it here." : "None yet."}</p>}
    </>
  );
}
