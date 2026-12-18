import type { Metadata } from "next";
import { CharacterGrid } from "@/features/characters/character-grid";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/characters");

export default function Page() {
  return <CharacterGrid />;
}
