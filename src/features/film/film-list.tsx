"use client";

import Link from "next/link";
import { fileUrl } from "@/client/api";
import { useFilms } from "@/client/hooks";
import { styleOf, type StyleId } from "@/lib/film";
import { ColourScript } from "./style-chips";

export function FilmList() {
  const { data } = useFilms();
  if (!data || data.length === 0) return null;
  return (
    <section aria-labelledby="films" className="mt-14">
      <h2 id="films" className="mb-4 text-2xl">Your films</h2>
      <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {data.map((f) => (
          <li key={f.id}>
            <Link href={`/film/${f.id}`} className="group block">
              <span className="flex aspect-[21/9] gap-1 overflow-hidden rounded-2xl bg-[#eef2f7] transition-shadow group-hover:shadow-lift">
                {f.covers.length > 0
                  // eslint-disable-next-line @next/next/no-img-element
                  ? f.covers.map((id) => <img key={id} src={fileUrl(id, 320)} alt="" loading="lazy" className="h-full w-0 min-w-0 flex-1 object-cover" />)
                  : <ColourScript style={f.style as StyleId} className="size-full rounded-none opacity-70" />}
              </span>
              <span className="mt-2.5 flex items-baseline justify-between gap-3"><span className="display truncate font-medium">{f.title}</span><span className="nums shrink-0 text-[13px] text-muted">{f.shots} {f.shots === 1 ? "shot" : "shots"}</span></span>
              <span className="block truncate text-sm text-muted">{styleOf(f.style).name}. {f.logline}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
