import type { Metadata } from "next";
import { CharacterPage } from "@/features/characters/character-editor";

export const metadata: Metadata = { title: "Character" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <CharacterPage id={(await params).id} />;
}
