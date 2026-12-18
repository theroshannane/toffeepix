import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { landingByCategory } from "@/content/landing";
import { SiteFooter, SiteHeader } from "@/features/landing/site-header";
import { CATEGORY_LABEL } from "@/lib/landing";
import { PLANS } from "@/lib/plans";
import { pageMetadata, SITE_NAME } from "@/lib/seo";
import { currentUser } from "@/server/current-user";
import { env } from "@/server/env";

export const metadata: Metadata = pageMetadata("/tools");

/** Lets search engines read the hub as one list of tools. */
function ToolList() {
  const items = landingByCategory().flatMap(([, pages]) => pages);
  const data = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${SITE_NAME} tools and AI models`,
    itemListElement: items.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.h1, url: `${env.appUrl}/${p.slug}` })),
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

/** Every tool, model and guide in one place, grouped the way the studio is. */
export default async function ToolsPage() {
  const isIn = (await currentUser()) !== null;
  return (
    <>
      <SiteHeader isIn={isIn} path="/tools" />
      <main className="mx-auto max-w-[1600px] px-3 pt-8 sm:px-5 sm:pt-12">
        <ToolList />
        <header className="rounded-[24px] border border-line bg-[radial-gradient(80%_120%_at_50%_-20%,rgb(255_178_31/14%),transparent_60%)] p-6 sm:p-10">
          <h1 className="caps max-w-4xl text-[clamp(2.1rem,1.2rem+3vw,4rem)]">Free AI tools for images, video, voice and 3D</h1>
          <p className="mt-5 max-w-3xl text-lg text-soft">Every tool and AI model on ToffeePix, with what it does and what it costs. Each account starts with {PLANS.free.credits} free credits, once, with no card. Every studio shows the price before you press make, and failed work costs nothing.</p>
          <Link href="/create" className="btn btn-primary mt-7 min-h-[50px] px-6 text-base">Open the studio<ArrowRight size={18} aria-hidden="true" /></Link>
        </header>
        {landingByCategory().map(([category, pages]) => (
          <section key={category} aria-labelledby={`c-${category}`} className="pt-14">
            <h2 id={`c-${category}`} className="caps text-[26px] sm:text-[34px]">{CATEGORY_LABEL[category]}</h2>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {pages.map((p) => (
                <li key={p.slug}>
                  <Link href={`/${p.slug}`} className="card flex h-full flex-col p-5 transition-colors hover:border-accent/60">
                    <span className="text-[18px] font-medium text-ink">{p.h1}</span>
                    <span className="mt-2 text-sm text-muted">{p.description}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
      <SiteFooter isOpen={env.inviteCode === ""} />
    </>
  );
}
