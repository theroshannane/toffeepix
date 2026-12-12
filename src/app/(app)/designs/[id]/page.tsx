import type { Metadata } from "next";
import { DesignPage } from "@/features/designs/design-editor";

export const metadata: Metadata = { title: "Design" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <DesignPage id={(await params).id} />;
}
