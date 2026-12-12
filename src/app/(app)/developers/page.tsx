import type { Metadata } from "next";
import { DevelopersView } from "@/features/account/developers-view";

export const metadata: Metadata = { title: "Developers" };

export default function Page() {
  return <DevelopersView />;
}
