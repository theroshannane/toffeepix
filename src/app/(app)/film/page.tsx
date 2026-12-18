import type { Metadata } from "next";
import { FilmForm } from "@/features/film/film-form";
import { FilmList } from "@/features/film/film-list";
import { PageHead } from "@/features/shell/shell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/film");

export default async function Page({ searchParams }: { searchParams: Promise<{ character?: string | string[]; idea?: string | string[] }> }) {
  const { character, idea } = await searchParams;
  return (
    <div className="mx-auto max-w-4xl">
      <PageHead title="Film">From an idea to a short film, one shot at a time.</PageHead>
      <FilmForm character={typeof character === "string" ? character : ""} idea={typeof idea === "string" ? idea.slice(0, 6000) : ""} />
      <FilmList />
    </div>
  );
}
