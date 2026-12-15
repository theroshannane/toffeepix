"use client";

import { UserRound } from "lucide-react";
import Link from "next/link";
import { fileUrl } from "@/client/api";
import { useCharacters } from "@/client/hooks";

interface Props { ids: string[]; max: number; onChange: (ids: string[]) => void; invite?: boolean }

/** Tap a face to put that character in. */
export function CharacterPicker({ ids, max, onChange, invite }: Props) {
  const { data } = useCharacters();
  if (!data || data.length === 0) return invite ? <p className="text-sm text-muted">Want the same person in every shot? <Link href="/characters/new" className="font-medium text-accent-deep underline underline-offset-4">Save a character</Link></p> : null;
  const toggle = (id: string) => onChange(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id].slice(-max));
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-medium">Characters</legend>
      <div className="flex flex-wrap gap-2">
        {data.map((c) => (
          <label key={c.id} className="flex cursor-pointer items-center gap-2 rounded-full border border-line py-1 pr-3.5 pl-1 text-sm transition-colors hover:border-field has-checked:border-accent has-checked:bg-accent-wash has-checked:text-accent-deep has-focus-visible:outline-2 has-focus-visible:outline-accent">
            <input type="checkbox" className="sr-only" checked={ids.includes(c.id)} onChange={() => toggle(c.id)} />
            {c.references[0]
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={fileUrl(c.references[0], 320)} alt="" className="size-8 rounded-full object-cover" />
              : <span className="grid size-8 place-items-center rounded-full bg-paper"><UserRound size={16} /></span>}
            {c.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
