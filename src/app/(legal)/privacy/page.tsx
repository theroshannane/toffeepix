import type { Metadata } from "next";
import { ChangeAnalyticsChoice } from "@/features/analytics/consent";
import { company, contact, LegalPage, type Section } from "@/features/legal/legal-page";
import { env } from "@/server/env";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/privacy");

const sections = (): Section[] => [
  { title: "What we keep", text: [`${company()} keeps what it needs to run your account:`], list: ["Your name, email and a scrambled copy of your password.", "What you write, upload and make here.", "The consent you give when you save a character based on a real person.", "Credits, payments and what each thing cost.", "Sign-in records: the time, your internet address and your browser."] },
  { title: "What we use it for", text: ["To run ToffeePix, take payments, stop abuse and fix problems. We do not sell your information, show you adverts or train AI models on your work."] },
  { title: "Who else sees it", text: ["To make something, we send what you wrote, and any picture you chose, to the company whose AI model makes it. They handle it under their own terms."], list: ["fal.ai, for images, video and sound.", "Google (Gemini), for planning, writing, search, quality checks and some images and video.", "Razorpay, when you pay. We never see your card.", "Hostinger, where our server runs.", "Google (Gmail), to send password emails.", ...(env.gaMeasurementId ? ["Google Analytics, only if you say yes, to count visits and see which pages are used."] : [])] },
  { title: "Search and quality checks", text: ["To let you search your library, we have Google's AI look at each picture and write a short description. Only people in your workspace see it."] },
  { title: "Cookies", text: env.gaMeasurementId ? ["One cookie keeps you signed in.", "We ask before anything else. If you say yes, Google Analytics sets cookies to count visits and see which pages are used. Its advertising features are off, and we never sell or share that data for adverts. If you say no, it never loads. The answer is kept in your browser, and you can change it here at any time."] : ["One cookie keeps you signed in. There is no tracking and no advertising cookie."] },
  { title: "How long", text: ["Your work stays until you delete it. A deleted file is removed from our server at once. Deleting your account removes your files, projects, brands, characters and credits. Database backups that still list them are gone within 14 days. Payment records stay as long as tax law asks."] },
  { title: "Keeping it safe", text: ["Everything travels encrypted. Passwords are scrambled so nobody can read them. Each workspace is kept apart from the others. No system is perfect, so please use a password you use nowhere else."] },
  { title: "Your choices", text: ["You can download your files, change your name and password, or delete your account at any time. You can ask us what we hold about you, or ask us to correct it."] },
  { title: "Contact", text: [`For anything about your information, write to ${contact()}.`] },
];

export default function PrivacyPage() {
  const extras = env.gaMeasurementId ? { Cookies: <ChangeAnalyticsChoice /> } : {};
  return <LegalPage title="Privacy" lead="What we keep about you, why, and who else sees it." sections={sections()} extras={extras} />;
}
