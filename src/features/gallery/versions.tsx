"use client";

import { useQuery } from "@tanstack/react-query";
import { Box } from "lucide-react";
import { api, fileUrl, type Asset } from "@/client/api";

/** The other files made from the same first one. */
export function Versions({ asset, onOpen }: { asset: Asset; onOpen: (asset: Asset) => void }) {
  const { data } = useQuery({ queryKey: ["assets", "versions", asset.id], queryFn: () => api<Asset[]>(`/assets/${asset.id}/versions`) });
  if (!data || data.length < 2) return null;
  return (
    <div>
      <h3 className="mb-2 text-sm">Versions</h3>
      <ul className="flex gap-2 overflow-x-auto pb-1">
        {data.map((a, i) => (
          <li key={a.id} className="shrink-0">
            <button type="button" onClick={() => onOpen(a)} aria-current={a.id === asset.id} aria-label={i === 0 ? "The first one" : `Version ${i + 1}`} className="block size-16 overflow-hidden rounded-xl bg-paper ring-accent ring-inset aria-[current=true]:ring-3">
              {a.kind === "image" || a.hasPoster
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={fileUrl(a.id, 320)} alt="" className={`size-full object-cover ${a.id === asset.id ? "scale-90 rounded-lg" : ""}`} />
                : <span className="grid size-full place-items-center text-muted"><Box size={20} /></span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
