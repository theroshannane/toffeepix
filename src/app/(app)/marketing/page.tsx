import type { Metadata } from "next";
import { CampaignForm } from "@/features/plans/campaign-form";
import { PlanList } from "@/features/plans/plan-list";
import { PageHead } from "@/features/shell/shell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/marketing");

export default function MarketingPage() {
  return <div className="mx-auto max-w-4xl"><PageHead title="Plan a campaign">Who to talk to, what to say, and the pictures and video to say it with. It uses your facts and does not make any up.</PageHead><CampaignForm /><PlanList kind="campaign" /></div>;
}
