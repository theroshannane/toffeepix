import type { Metadata } from "next";
import { ObjectsView } from "@/features/objects/objects-view";

export const metadata: Metadata = { title: "3D objects" };

export default async function Page({ searchParams }: { searchParams: Promise<{ prompt?: string; ref?: string }> }) {
  const { prompt = "", ref = null } = await searchParams;
  return <ObjectsView start={{ prompt: prompt.slice(0, 1000), ref }} />;
}
