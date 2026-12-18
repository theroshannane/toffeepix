import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { CATEGORY_LABEL, creditsForModel, fillTokens, type LandingPage } from "@/lib/landing";
import { findModel, type Model } from "@/lib/models";
import { CREDIT_COST_USD, PLANS } from "@/lib/plans";
import { SITE_NAME } from "@/lib/seo";

/** Picture tools whose price grows with the size of the picture. */
const SIZE_PRICED = new Set(["repaint", "expand"]);

/** One piece a model makes, in the unit people buy it in. */
function pieceFor(m: Model): { label: string; amount: number } {
  if (m.use === "voice") return { label: "per 1,000 letters", amount: 1000 };
  if (SIZE_PRICED.has(m.id)) return { label: "for a studio-size picture, more for larger ones", amount: 0 };
  if (m.kind === "image" || m.kind === "model") return { label: "per picture", amount: 0 };
  if (m.followsSource) return { label: "per 5 seconds of your clip", amount: 5 };
  const seconds = m.durations[0] ?? 5;
  return { label: m.durations.length ? `for ${seconds} seconds` : "per piece", amount: seconds };
}

const KIND_LABEL: Record<Model["kind"], string> = { image: "Image", video: "Video", audio: "Audio", model: "3D object" };

/** What one credit costs on the Creator plan, so a credit count means money. */
function creditPrice(): string {
  const plan = PLANS.creator;
  const inr = plan.inr / plan.credits;
  const usd = plan.usd / plan.credits;
  return `On the ${plan.name} plan a credit costs about ₹${inr.toFixed(2)} (US$${usd.toFixed(3)}). Each credit covers up to US$${CREDIT_COST_USD} of AI time.`;
}

/** Search engines and AI assistants read this to know what the page is, its steps and its answers. */
function PageData({ page, url }: { page: LandingPage; url: string }) {
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebPage", "@id": `${url}#page`, url, name: page.h1, description: page.description, inLanguage: "en", isPartOf: { "@id": `${new URL(url).origin}/#website` }, primaryImageOfPage: `${new URL(url).origin}/og/${page.slug}`, about: { "@type": "SoftwareApplication", name: SITE_NAME, applicationCategory: "MultimediaApplication", operatingSystem: "Web" } },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: SITE_NAME, item: `${new URL(url).origin}/` },
        { "@type": "ListItem", position: 2, name: "Tools", item: `${new URL(url).origin}/tools` },
        { "@type": "ListItem", position: 3, name: page.h1, item: url },
      ] },
      { "@type": "HowTo", name: page.h1, step: page.steps.map((s, i) => ({ "@type": "HowToStep", position: i + 1, name: s.title, text: fillTokens(s.text) })) },
      { "@type": "FAQPage", mainEntity: page.faqs.map((f) => ({ "@type": "Question", name: fillTokens(f.q), acceptedAnswer: { "@type": "Answer", text: fillTokens(f.a) } })) },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(graph).replace(/</g, "\\u003c") }} />;
}

/** A search page for one tool or model: the answer first, then how, the real prices, the detail and the questions. */
export function LandingView({ page, url, related }: { page: LandingPage; url: string; related: LandingPage[] }) {
  const models = page.models.map(findModel).filter((m): m is Model => m !== undefined);
  return (
    <article>
      <PageData page={page} url={url} />
      <header className="mx-auto max-w-[1600px] px-3 pt-8 sm:px-5 sm:pt-12">
        <div className="rounded-[24px] border border-line bg-[radial-gradient(80%_120%_at_50%_-20%,rgb(255_178_31/14%),transparent_60%)] p-6 sm:p-10">
          <nav aria-label="Breadcrumb" className="text-sm text-muted"><ol className="flex flex-wrap gap-1.5"><li><Link href="/" className="hover:text-ink">Home</Link> /</li><li><Link href="/tools" className="hover:text-ink">Tools</Link> /</li><li aria-current="page" className="text-soft">{CATEGORY_LABEL[page.category]}</li></ol></nav>
          <h1 className="caps mt-4 max-w-4xl text-[clamp(2.1rem,1.2rem+3vw,4rem)]">{page.h1}</h1>
          <p className="mt-5 max-w-3xl text-lg text-soft">{fillTokens(page.answer)}</p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link href={page.cta.href} className="btn btn-primary min-h-[50px] px-6 text-base">{page.cta.label}<ArrowRight size={18} aria-hidden="true" /></Link>
            {page.cta.href !== "/pricing" && <Link href="/pricing" className="btn btn-plain min-h-[50px] px-6 text-base">See pricing</Link>}
            <p className="text-sm text-muted">{fillTokens("{free} free credits to start. No card needed.")}</p>
          </div>
        </div>
      </header>

      <section aria-labelledby="how" className="mx-auto max-w-[1600px] px-3 pt-14 sm:px-5">
        <h2 id="how" className="caps text-[26px] sm:text-[34px]">How it works</h2>
        <ol className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {page.steps.map((s, i) => <li key={s.title} className="card p-6"><p className="caps nums text-[36px] text-accent">0{i + 1}</p><h3 className="mt-3 text-[20px]">{fillTokens(s.title)}</h3><p className="mt-2 text-soft">{fillTokens(s.text)}</p></li>)}
        </ol>
      </section>

      {models.length > 0 && (
        <section aria-labelledby="prices" className="mx-auto max-w-[1600px] px-3 pt-14 sm:px-5">
          <h2 id="prices" className="caps text-[26px] sm:text-[34px]">Models and prices</h2>
          <p className="mt-2 max-w-2xl text-soft">The price is shown before you press make. If a model fails, every credit comes back.</p>
          <div className="mt-5 overflow-x-auto rounded-[16px] border border-line">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-surface text-muted"><tr><th scope="col" className="p-4 font-medium">Model</th><th scope="col" className="p-4 font-medium">Makes</th><th scope="col" className="p-4 font-medium">Good for</th><th scope="col" className="p-4 font-medium">Options</th><th scope="col" className="p-4 text-right font-medium">Credits</th></tr></thead>
              <tbody>
                {models.map((m) => {
                  const piece = pieceFor(m);
                  const options = m.durations.length ? `${m.durations.join(", ")} seconds` : m.kind === "image" ? m.aspects.join(", ") : "";
                  return (
                    <tr key={m.id} className="border-t border-line">
                      <th scope="row" className="p-4 font-medium text-ink">{m.name}{m.open && <span className="ml-2 rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">Open source</span>}</th>
                      <td className="p-4 text-soft">{KIND_LABEL[m.kind]}</td>
                      <td className="p-4 text-soft">{m.blurb}</td>
                      <td className="p-4 text-soft">{options}</td>
                      <td className="nums p-4 text-right text-ink">{m.free ? "Free" : `${creditsForModel(m.id, piece.amount)} ${piece.label}`}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm text-muted">{creditPrice()}</p>
        </section>
      )}

      <div className="mx-auto flex max-w-[860px] flex-col gap-12 px-3 pt-16 sm:px-5">
        {page.sections.map((s, i) => (
          <section key={s.heading} aria-labelledby={`s${i}`}>
            <h2 id={`s${i}`} className="text-[26px] font-semibold sm:text-[30px]">{fillTokens(s.heading)}</h2>
            {s.paragraphs.map((p) => <p key={p} className="mt-4 text-[17px] leading-relaxed text-soft">{fillTokens(p)}</p>)}
            {s.bullets && <ul className="mt-4 list-disc space-y-2 pl-5 text-[17px] text-soft">{s.bullets.map((b) => <li key={b}>{fillTokens(b)}</li>)}</ul>}
          </section>
        ))}

        <section aria-labelledby="faq">
          <h2 id="faq" className="text-[26px] font-semibold sm:text-[30px]">Questions people ask</h2>
          <div className="mt-4 divide-y divide-line rounded-[16px] border border-line">
            {page.faqs.map((f) => (
              <details key={f.q} className="group p-5 open:bg-surface">
                <summary className="cursor-pointer list-none text-[17px] font-medium text-ink marker:hidden"><h3 className="inline">{fillTokens(f.q)}</h3></summary>
                <p className="mt-3 text-soft">{fillTokens(f.a)}</p>
              </details>
            ))}
          </div>
        </section>

        <section aria-labelledby="try" className="card p-6 sm:p-8">
          <h2 id="try" className="caps text-[24px]">Try it now</h2>
          <p className="mt-2 text-soft">{fillTokens("Every account starts with {free} free credits, once, with no card. You see the price of each piece before anything is spent.")}</p>
          <Link href={page.cta.href} className="btn btn-primary mt-5 min-h-[48px] px-6">{page.cta.label}<ArrowRight size={18} aria-hidden="true" /></Link>
        </section>

        {related.length > 0 && (
          <nav aria-labelledby="next">
            <h2 id="next" className="text-[22px] font-semibold">Read next</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">{related.map((r) => <li key={r.slug}><Link href={`/${r.slug}`} className="card block p-5 transition-colors hover:border-accent/60"><span className="block font-medium text-ink">{r.h1}</span><span className="mt-1 block text-sm text-muted">{r.description}</span></Link></li>)}</ul>
          </nav>
        )}
      </div>
    </article>
  );
}
