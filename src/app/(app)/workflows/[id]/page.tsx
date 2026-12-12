import type { Metadata } from "next";
import { WorkflowPage } from "@/features/automate/workflow-editor";

export const metadata: Metadata = { title: "Workflow" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <WorkflowPage id={(await params).id} />;
}
