"use client";

import { Plus, UserRound } from "lucide-react";
import Link from "next/link";
import { fileUrl, problem, type Character } from "@/client/api";
import { useCharacters } from "@/client/hooks";
import { Empty, Problem } from "@/components/ui";
import { PageHead } from "@/features/shell/shell";

const NEW = <Link href="/characters/new" className="btn btn-primary"><Plus size={18} />New character</Link>;

function CastCard({ person }: { person: Character }) {
  return (
    <li>
      <Link href={`/characters/${person.id}`} className="group block">
        <span className="relative block aspect-[4/5] overflow-hidden rounded-[22px] bg-[#eef2f7] transition-shadow duration-300 group-hover:shadow-lift">
          {person.references[0]
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={fileUrl(person.references[0], 640)} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 ease-settle group-hover:scale-[1.03]" />
            : <span className="grid size-full place-items-center text-[#98a2b3]"><UserRound size={56} strokeWidth={1.2} /></span>}
        </span>
        <span className="display mt-3 block text-lg font-medium">{person.name}</span>
        <span className="block truncate text-sm text-muted">{person.appearance || "No description yet"}</span>
      </Link>
    </li>
  );
}

export function CharacterGrid() {
  const { data, isPending, isError, error, refetch } = useCharacters();
  return (
    <>
      <PageHead title="Characters" action={data && data.length > 0 ? NEW : undefined}>Save a face once. Use it in any picture or film.</PageHead>
      {isError ? <Problem onRetry={() => void refetch()}>{problem(error)}</Problem>
        : isPending ? <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4" aria-busy="true" aria-label="Loading">{[0, 1, 2, 3].map((i) => <div key={i} className="developing aspect-[4/5] rounded-[22px]" />)}</div>
        : data.length === 0 ? <Empty title="Nobody here yet" action={NEW}>Make someone up, or add a person who said yes.</Empty>
        : <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">{data.map((person) => <CastCard key={person.id} person={person} />)}</ul>}
    </>
  );
}
