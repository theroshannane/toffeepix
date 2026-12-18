import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findLanding, LANDING_PAGES } from "@/content/landing";
import { LandingView } from "@/features/landing/landing-view";
import { SiteFooter, SiteHeader } from "@/features/landing/site-header";
import type { LandingPage } from "@/lib/landing";
import { metadataFor } from "@/lib/seo";
import { currentUser } from "@/server/current-user";
import { env } from "@/server/env";

/** Only the pages in the list exist; any other address here is a real 404. */
export const dynamicParams = false;

export function generateStaticParams(): { slug: string }[] {
  return LANDING_PAGES.map((p) => ({ slug: p.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = findLanding((await params).slug);
  if (!page) return {};
  const meta = metadataFor({ path: `/${page.slug}`, title: page.title, description: page.description });
  const image = { url: `/og/${page.slug}`, width: 1200, height: 630, alt: page.h1 };
  return { ...meta, openGraph: { ...meta.openGraph, images: [image] }, twitter: { ...meta.twitter, images: [image.url] } };
}

export default async function LandingRoute({ params }: Props) {
  const page = findLanding((await params).slug);
  if (!page) notFound();
  const isIn = (await currentUser()) !== null;
  const related = page.related.map(findLanding).filter((p): p is LandingPage => p !== undefined);
  return (
    <>
      <SiteHeader isIn={isIn} path={`/${page.slug}`} />
      <main><LandingView page={page} url={`${env.appUrl}/${page.slug}`} related={related} /></main>
      <SiteFooter isOpen={env.inviteCode === ""} />
    </>
  );
}
