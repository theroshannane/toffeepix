import type { Metadata } from "next";
import { SoundWorkspace } from "@/features/sound/sound-workspace";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/sound");

export default async function SoundPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const given = Object.entries(await searchParams).filter((entry): entry is [string, string] => typeof entry[1] === "string");
  return <SoundWorkspace start={new URLSearchParams(given).toString()} />;
}
