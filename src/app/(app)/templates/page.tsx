import type { Metadata } from "next";
import { TemplatesView } from "@/features/automate/templates-view";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/templates");

export default function Page() {
  return <TemplatesView />;
}
