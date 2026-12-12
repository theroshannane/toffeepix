import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminView } from "@/features/account/admin-view";
import { requireSession } from "@/server/current-user";

export const metadata: Metadata = { title: "Numbers" };

export default async function AdminPage() {
  if (!(await requireSession()).isAdmin) notFound();
  return <AdminView />;
}
