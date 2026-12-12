import type { Metadata } from "next";
import { MotionView } from "@/features/motion/motion-view";

export const metadata: Metadata = { title: "Copy a movement" };

export default async function Page({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  return <MotionView start={(await searchParams).ref ?? null} />;
}
