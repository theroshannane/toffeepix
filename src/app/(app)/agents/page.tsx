import type { Metadata } from "next";
import { AgentsView } from "@/features/automate/agents-view";

export const metadata: Metadata = { title: "Agents" };

export default function Page() { return <AgentsView />; }
