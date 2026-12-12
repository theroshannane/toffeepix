import type { Metadata } from "next";
import { LooksView } from "@/features/looks/looks-view";

export const metadata: Metadata = { title: "Looks" };

export default async function Page({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  return <LooksView start={(await searchParams).ref ?? null} />;
}
