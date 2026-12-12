import type { Metadata } from "next";
import { FilmView } from "@/features/film/film-view";

export const metadata: Metadata = { title: "Film" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <FilmView id={(await params).id} />;
}
