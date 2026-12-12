import type { Metadata } from "next";
import { DesignsView } from "@/features/designs/designs-view";

export const metadata: Metadata = { title: "Design" };

export default async function Page({ searchParams }: { searchParams: Promise<{ words?: string; plan?: string; product?: string }> }) {
  const { words = "", plan = "", product = "" } = await searchParams;
  return <DesignsView start={{ words: words.slice(0, 4000), plan, product }} />;
}
