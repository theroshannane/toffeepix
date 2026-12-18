import type { Metadata } from "next";
import { AgentsView } from "@/features/automate/agents-view";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/agents");

export default function Page() { return <AgentsView />; }
