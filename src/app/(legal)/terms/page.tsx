import type { Metadata } from "next";
import { company, contact, LegalPage, type Section } from "@/features/legal/legal-page";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/terms");

const sections = (): Section[] => [
  { title: "What this is", text: [`${company()} runs ToffeePix, a place to make pictures, video, sound and adverts with AI. It is a private preview, so things may change, break or stop.`, "You need an invite and must be 18 or older."] },
  { title: "Your account", text: ["Keep your password to yourself. You are responsible for what is done with your account. Tell us at once if someone else gets in."] },
  { title: "Credits", text: ["You pay with credits. The price shows before anything is made, and nothing starts until you approve it."], list: ["If something fails, every credit comes back by itself.", "If you do not like a result that worked, the credits are still spent.", "Credits from a 30 day plan end with it. Credits you buy last a year. Free credits are given once.", "Plans do not renew by themselves.", "Payments are not refunded, except when we charged you by mistake. The refund policy has the details.", "Credits cannot be moved to another account or turned into cash, except where the law says so."] },
  { title: "Who owns what you make", text: ["What you put in stays yours. As far as the law allows, what you make is yours too, including for paid work. In some countries AI work has little or no copyright, and someone else may get a similar result."] },
  { title: "What you may not make", text: ["Do not use ToffeePix to make any of these:"], list: ["A real person's face or voice without their clear permission.", "Anything sexual about a real person, or about anyone under 18.", "Anything meant to pass off as a real person, company, event or record.", "Harassment, hate, threats, scams or anything against the law.", "Work that copies someone's brand, character or art without the right to it."] },
  { title: "Real people", text: ["When you save a character based on a real person, you confirm they agreed to it, or that it is you. Keep proof. Be open that the result was made with AI, and follow any rule where you live that says you must label it."] },
  { title: "Check before you publish", text: ["AI gets things wrong. Check every fact, price, name and claim before you use it, above all in adverts. You are responsible for what you publish."] },
  { title: "When we may stop you", text: ["We may remove content or close an account that breaks these rules. You can delete your account at any time in Settings."] },
  { title: "No promises", text: ["ToffeePix comes as it is. We do not promise it will always work or suit your purpose. As far as the law allows, we are not liable for lost profit, data or business, and never for more than you paid us in the last three months."] },
  { title: "Contact", text: [`Questions? Write to ${contact()}.`] },
];

export default function TermsPage() {
  return <LegalPage title="Terms" lead="The rules for using ToffeePix, in plain words." sections={sections()} />;
}
