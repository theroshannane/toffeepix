import type { Metadata } from "next";
import { WorkflowsView } from "@/features/automate/workflows-view";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/workflows");

export default function Page() { return <WorkflowsView />; }
