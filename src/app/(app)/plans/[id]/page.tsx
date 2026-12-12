import type { Metadata } from "next";
import { PlanView } from "@/features/plans/plan-view";

export const metadata: Metadata = { title: "Plan" };

export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  return <PlanView id={(await params).id} />;
}
