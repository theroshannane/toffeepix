import type { Metadata, Viewport } from "next";
import { Inter, Poppins } from "next/font/google";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { env } from "@/server/env";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const poppins = Poppins({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-poppins", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  return {
    metadataBase: new URL(env.appUrl),
    title: { default: "ToffeePix: images and video, priced before you press make", template: "%s · ToffeePix" },
    description: "Describe what you need. See what it costs. Get images, video and whole campaigns, and pay nothing when something fails.",
    // Hidden from search engines until ALLOW_INDEXING is on for the public address.
    ...(env.allowIndexing ? {} : { robots: { index: false, follow: false } }),
  };
}
export const viewport: Viewport = { themeColor: "#ffffff" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Pages carry a fresh security nonce, so they are made per request.
  await connection();
  return <html lang="en" className={`${inter.variable} ${poppins.variable}`}><body>{children}</body></html>;
}
