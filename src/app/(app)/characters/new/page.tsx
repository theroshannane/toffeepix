import type { Metadata } from "next";
import { CharacterEditor } from "@/features/characters/character-editor";

export const metadata: Metadata = { title: "New character" };

export default function Page() {
  return <CharacterEditor person={null} />;
}
