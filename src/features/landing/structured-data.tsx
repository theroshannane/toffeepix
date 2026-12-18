import { PACKS, PLANS } from "@/lib/plans";
import { OG_IMAGE, PAGES, SITE_NAME, SOURCE_URL } from "@/lib/seo";
import { env } from "@/server/env";

/** Who runs the site and what it sells, in the form search engines read. Prices come from the same list the shop uses. */
export function StructuredData() {
  const url = env.appUrl;
  const paid = Object.values(PLANS).filter((p) => p.inr > 0);
  const prices = [...paid.map((p) => p.inr), ...PACKS.map((p) => p.inr)];
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": `${url}/#organization`, name: SITE_NAME, url, logo: `${url}/apple-icon.png`, sameAs: [SOURCE_URL], ...(env.contactEmail ? { email: env.contactEmail } : {}) },
      { "@type": "WebSite", "@id": `${url}/#website`, name: SITE_NAME, url, publisher: { "@id": `${url}/#organization` }, inLanguage: "en" },
      {
        "@type": "SoftwareApplication",
        name: SITE_NAME,
        url,
        description: PAGES["/"]?.description,
        applicationCategory: "MultimediaApplication",
        operatingSystem: "Web",
        image: `${url}${OG_IMAGE.url}`,
        publisher: { "@id": `${url}/#organization` },
        offers: { "@type": "AggregateOffer", priceCurrency: "INR", lowPrice: 0, highPrice: Math.max(...prices), offerCount: paid.length + PACKS.length + 1 },
      },
    ],
  };
  // Escaping "<" keeps the JSON from closing the script tag early.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(graph).replace(/</g, "\\u003c") }} />;
}
