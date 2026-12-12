import type { Metadata } from "next";
import { WorldsView } from "@/features/worlds/worlds-view";

export const metadata: Metadata = { title: "Worlds" };

export default async function Page({ searchParams }: { searchParams: Promise<{ object?: string }> }) {
  return <WorldsView objectId={(await searchParams).object ?? null} />;
}
