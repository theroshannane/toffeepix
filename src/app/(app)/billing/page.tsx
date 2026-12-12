import type { Metadata } from "next";
import { BillingView } from "@/features/account/billing-view";

export const metadata: Metadata = { title: "Credits and plan" };

export default function Page() {
  return <BillingView />;
}
