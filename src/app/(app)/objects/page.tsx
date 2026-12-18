import type { Metadata } from "next";
import { ObjectsView } from "@/features/objects/objects-view";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/objects");

export default async function Page({ searchParams }: { searchParams: Promise<{ prompt?: string; ref?: string }> }) {
  const { prompt = "", ref = null } = await searchParams;
  return <ObjectsView start={{ prompt: prompt.slice(0, 1000), ref }} />;
}
