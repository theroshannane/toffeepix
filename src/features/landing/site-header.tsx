import Link from "next/link";
import { Wordmark } from "@/components/logo";

const STUDIO_LINKS = [{ href: "/create", label: "Create" }, { href: "/film", label: "Film" }, { href: "/sound", label: "Sound" }, { href: "/designs", label: "Design" }, { href: "/workflows", label: "Automate" }];

/** The bar along the top of the public pages. Every studio opens without an account. */
export function SiteHeader({ isIn }: { isIn: boolean }) {
  return (
    <header className="glass sticky top-0 z-30">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-5 sm:px-8">
        <Link href="/" aria-label="ToffeePix"><Wordmark /></Link>
        <nav aria-label="Studios" className="hidden items-center gap-1 lg:flex">{STUDIO_LINKS.map((l) => <Link key={l.href} href={l.href} className="btn btn-quiet">{l.label}</Link>)}<Link href="/pricing" className="btn btn-quiet">Pricing</Link></nav>
        <nav aria-label="Account" className="flex items-center gap-1">
          <Link href="/pricing" className="btn btn-quiet max-sm:hidden lg:hidden">Pricing</Link>
          {!isIn && <Link href="/sign-in" className="btn btn-quiet max-sm:hidden">Sign in</Link>}
          <Link href={isIn ? "/home" : "/create"} className="btn btn-primary">{isIn ? "Open the studio" : "Start making"}</Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter({ isOpen }: { isOpen: boolean }) {
  return (
    <footer className="border-t border-line"><div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-muted sm:px-8"><Wordmark /><nav aria-label="Legal" className="flex gap-5"><Link href="/pricing" className="hover:text-ink hover:underline">Pricing</Link><Link href="/terms" className="hover:text-ink hover:underline">Terms</Link><Link href="/privacy" className="hover:text-ink hover:underline">Privacy</Link></nav><p>{isOpen ? "Try every studio free" : "Private preview"}</p></div></footer>
  );
}
