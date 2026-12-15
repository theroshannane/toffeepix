import type { Metadata } from "next";
import { company, contact, LegalPage, phone, type Section } from "@/features/legal/legal-page";
import { env } from "@/server/env";

export const metadata: Metadata = { title: "Contact", description: "How to reach the people who run ToffeePix." };

const sections = (): Section[] => [
  { title: "Email", text: [`For help with a result, a payment, your account or a partnership, write to ${contact()}.`] },
  ...(phone() ? [{ title: "Phone and WhatsApp", text: [`Call or WhatsApp ${phone()}.`] }] : []),
  { title: "When we reply", text: ["The team replies Monday to Saturday."] },
  { title: "About a payment", text: ["Include the email you signed in with, the date and the amount. The Razorpay payment ID (it starts with pay_) helps too, if you have it."] },
  { title: "Who runs ToffeePix", text: [`ToffeePix is run by ${company()}. It is online only and has no office to visit.`] },
];

export default function ContactPage() {
  const email = env.contactEmail;
  return (
    <LegalPage
      title="Contact"
      lead="Questions about a result, a payment or your account? Write to us."
      sections={sections()}
      extras={email ? { Email: <p className="mt-4"><a href={`mailto:${email}`} className="btn btn-primary min-h-[44px] px-5">Write an email</a></p> } : {}}
    />
  );
}
