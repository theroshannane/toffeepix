import type { Metadata } from "next";
import Link from "next/link";
import { company, contact, LegalPage, type Section } from "@/features/legal/legal-page";
import { PACKS, PLANS } from "@/lib/plans";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/refund-policy");

const paidPlans = Object.values(PLANS).filter((p) => p.inr > 0).map((p) => p.name);
const listed = (names: string[]) => `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

const sections = (): Section[] => [
  { title: "What this covers", text: [`This policy covers the paid plans (${listed(paidPlans)}) and the credit packs (${listed(PACKS.map((p) => `${p.credits.toLocaleString("en-US")} credits`))}) on ToffeePix.`] },
  { title: "Who you pay", text: [`Payments for ToffeePix are collected by ${company()} through Razorpay. ${company()} is the name you may see on the payment page and on your bank or card statement.`] },
  { title: "Try it before you pay", text: [`Every account starts with ${PLANS.free.credits} free credits. No card is needed, and you are not charged unless you choose a plan or a credit pack.`] },
  { title: "Nothing renews by itself", text: ["A plan is one payment for 30 days. A credit pack is one payment. Neither renews on its own, so there is nothing to cancel: a plan simply ends after its 30 days unless you buy it again.", "A plan's credits end with the plan. Credits from a pack last one year."] },
  { title: "When you get it", text: ["Plans and credits are digital. They are added to your account as soon as the payment is confirmed, usually within a minute. Nothing is shipped."] },
  { title: "Failed work", text: ["If something fails to make, the credits it used come back to your account by themselves. Credits are not money, so they are never paid back to your card."] },
  { title: "Refunds", text: ["Payments already made are not refunded, including for credits you have not used and for days left on a plan."] },
  { title: "If we charged you by mistake", text: ["If you were charged twice, or charged for something you did not get, tell us and we will return the extra amount to the payment method you used. It usually reaches you within 5 to 7 working days, depending on your bank.", "If money left your account but nothing was added, it is normally returned by itself within 5 to 7 working days. If it is not, write to us with your Razorpay payment ID.", "Nothing in this policy limits your rights under Indian consumer law."] },
  { title: "Questions", text: [`Write to ${contact()}.`] },
];

export default function RefundPolicyPage() {
  return (
    <LegalPage
      title="Refunds"
      lead="Plans and credit packs do not renew. Payments already made are not refunded."
      sections={sections()}
      extras={{ Questions: <p className="mt-3">See also the <Link href="/contact" className="underline underline-offset-4">contact page</Link> and the <Link href="/terms" className="underline underline-offset-4">terms</Link>.</p> }}
    />
  );
}
