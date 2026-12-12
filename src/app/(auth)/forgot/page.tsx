import type { Metadata } from "next";
import { ForgotForm } from "@/features/account/reset-forms";
import { isMailConnected } from "@/server/mail";

export const metadata: Metadata = { title: "Forgot your password?" };

export default function ForgotPage() {
  return <ForgotForm canEmail={isMailConnected()} />;
}
