import type { Metadata } from "next";
import { LooksView } from "@/features/looks/looks-view";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/looks");

export default async function Page({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  return <LooksView start={(await searchParams).ref ?? null} />;
}
