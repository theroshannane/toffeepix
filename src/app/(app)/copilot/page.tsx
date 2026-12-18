import type { Metadata } from "next";
import { CopilotForm } from "@/features/plans/copilot-form";
import { PlanList } from "@/features/plans/plan-list";
import { PageHead } from "@/features/shell/shell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/copilot");

export default function CopilotPage() {
  return <div className="mx-auto max-w-3xl"><PageHead title="Tell Copilot the job">It breaks the work into pieces, picks the models and shows the price. You change what you like, then approve.</PageHead><CopilotForm /><PlanList kind="copilot" /></div>;
}
