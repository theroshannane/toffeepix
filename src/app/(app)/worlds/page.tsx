import type { Metadata } from "next";
import { WorldsView } from "@/features/worlds/worlds-view";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/worlds");

export default async function Page({ searchParams }: { searchParams: Promise<{ object?: string }> }) {
  return <WorldsView objectId={(await searchParams).object ?? null} />;
}
