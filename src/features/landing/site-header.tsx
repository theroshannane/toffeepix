import { Tag as PriceTag } from "lucide-react";
import Link from "next/link";
import { LogoBadge, Wordmark } from "@/components/logo";
import { LANDING_PAGES } from "@/content/landing";
import { TopNav } from "@/features/shell/top-nav";
import { linkLabel } from "@/lib/landing";

const SOURCE = "https://github.com/theroshannane/toffeepix";

/** The bar along the top of the public pages: the same menus as inside, and every studio opens without an account. */
export function SiteHeader({ isIn, path = "/" }: { isIn: boolean; path?: string }) {
  return (
    <header className="sticky top-0 z-30 bg-canvas/88 backdrop-blur-xl">
      <div className="flex h-14 items-center gap-3 px-3 sm:px-5">
        <Link href="/" aria-label="ToffeePix home" className="flex shrink-0 items-center gap-2 rounded-[10px] pr-1"><LogoBadge size={32} /><span className="display text-[17px] font-bold tracking-tight lg:sr-only xl:not-sr-only">ToffeePix</span></Link>
        <TopNav path={path} isGuest={!isIn} />
        <nav aria-label="Account" className="ml-auto flex items-center gap-2">
          <Link href="/pricing" aria-current={path === "/pricing" ? "page" : undefined} className="chip max-sm:hidden"><PriceTag size={15} className="text-accent" aria-hidden="true" />Pricing</Link>
          {!isIn && <Link href="/sign-in" className="btn btn-quiet btn-small">Sign in</Link>}
          <Link href={isIn ? "/home" : "/create"} className="btn btn-primary btn-small">{isIn ? "Open the studio" : "Get started"}</Link>
        </nav>
      </div>
    </header>
  );
}

const COLUMNS = [
  { title: "Make", links: [{ href: "/create?kind=image", label: "Create image" }, { href: "/create?kind=video", label: "Create video" }, { href: "/film", label: "Short films" }, { href: "/sound", label: "Voices and music" }, { href: "/designs", label: "Posts" }] },
  { title: "Automate", links: [{ href: "/copilot", label: "Copilot" }, { href: "/marketing", label: "Campaigns" }, { href: "/workflows", label: "Workflows" }, { href: "/agents", label: "Agents" }, { href: "/templates", label: "Templates" }] },
  { title: "Kit", links: [{ href: "/characters", label: "Characters" }, { href: "/products", label: "Products" }, { href: "/looks", label: "Looks" }, { href: "/objects", label: "3D objects" }, { href: "/worlds", label: "Worlds" }] },
  { title: "ToffeePix", links: [{ href: "/pricing", label: "Pricing" }, { href: "/tools", label: "All tools" }, { href: SOURCE, label: "Source code" }, { href: "/terms", label: "Terms" }, { href: "/privacy", label: "Privacy" }, { href: "/refund-policy", label: "Refunds" }, { href: "/contact", label: "Contact" }] },
];

export function SiteFooter({ isOpen }: { isOpen: boolean }) {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto grid max-w-[1600px] gap-10 px-3 py-14 sm:px-5 lg:grid-cols-[minmax(0,1.2fr)_repeat(4,minmax(0,1fr))]">
        <div>
          <Wordmark />
          <p className="mt-4 max-w-xs text-sm text-muted">Images, video, sound and films from a sentence, priced before you press make. Open source under the AGPL.</p>
        </div>
        {COLUMNS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <p className="kicker text-soft">{c.title}</p>
            <ul className="mt-3 space-y-2 text-sm">{c.links.map((l) => <li key={l.href}><Link href={l.href} className="text-muted transition-colors hover:text-ink">{l.label}</Link></li>)}</ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line"><nav aria-label="Tools" className="mx-auto max-w-[1600px] px-3 py-10 sm:px-5"><p className="kicker text-soft"><Link href="/tools" className="hover:text-ink">All tools</Link></p><ul className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">{LANDING_PAGES.map((p) => <li key={p.slug}><Link href={`/${p.slug}`} className="text-muted transition-colors hover:text-ink">{linkLabel(p.slug)}</Link></li>)}</ul></nav></div>
      <div className="border-t border-line"><p className="mx-auto max-w-[1600px] px-3 py-5 text-[13px] text-muted sm:px-5">{isOpen ? "Every studio is open to try. You only sign up when you press make." : "Private preview"}</p></div>
    </footer>
  );
}
