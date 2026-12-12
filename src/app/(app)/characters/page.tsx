import type { Metadata } from "next";
import { CharacterGrid } from "@/features/characters/character-grid";

export const metadata: Metadata = { title: "Characters" };

export default function Page() {
  return <CharacterGrid />;
}
