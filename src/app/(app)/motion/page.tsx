import type { Metadata } from "next";
import { MotionView } from "@/features/motion/motion-view";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/motion");

export default async function Page({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  return <MotionView start={(await searchParams).ref ?? null} />;
}
