import type { Metadata } from "next";
import { TeamView } from "@/features/account/team-view";

export const metadata: Metadata = { title: "Team" };

export default function Page() {
  return <TeamView />;
}
