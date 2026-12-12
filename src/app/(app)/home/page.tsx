import type { Metadata } from "next";
import { HomeView } from "@/features/shell/home";
import { requireSession } from "@/server/current-user";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage() {
  const { user } = await requireSession();
  return <HomeView firstName={user.name.split(" ")[0] ?? user.name} />;
}
