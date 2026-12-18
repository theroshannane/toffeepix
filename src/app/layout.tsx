import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { AnalyticsConsent } from "@/features/analytics/consent";
import { OG_IMAGE } from "@/lib/seo";
import { env } from "@/server/env";
import "./globals.css";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-poppins", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  return {
    metadataBase: new URL(env.appUrl),
    title: { default: "ToffeePix: images and video, priced before you press make", template: "%s · ToffeePix" },
    description: "Describe what you need. See what it costs. Get images, video and whole campaigns, and pay nothing when something fails.",
    applicationName: "ToffeePix",
    openGraph: { type: "website", siteName: "ToffeePix", locale: "en_IN", images: [OG_IMAGE] },
    twitter: { card: "summary_large_image", images: [OG_IMAGE.url] },
    ...(env.googleSiteVerification ? { verification: { google: env.googleSiteVerification } } : {}),
    // Hidden from search engines until ALLOW_INDEXING is on for the public address.
    ...(env.allowIndexing ? {} : { robots: { index: false, follow: false } }),
  };
}
export const viewport: Viewport = { themeColor: "#09090b", colorScheme: "dark" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Pages carry a fresh security nonce, so they are made per request.
  await connection();
  const analyticsId = env.gaMeasurementId;
  return <html lang="en" className={poppins.variable}><body>{children}{analyticsId && <AnalyticsConsent id={analyticsId} />}</body></html>;
}
