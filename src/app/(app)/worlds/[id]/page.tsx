import type { Metadata } from "next";
import { WorldPage } from "@/features/worlds/world-editor";

export const metadata: Metadata = { title: "World" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <WorldPage id={(await params).id} />;
}
