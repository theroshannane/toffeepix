import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "@/components/logo";
import { env } from "@/server/env";

export interface Section { title: string; text: string[]; list?: string[] }

const CHANGED = "15 December 2026";

/** Who to write to. Until an address is set, guests reach the owner through whoever invited them. */
export const contact = (): string => env.contactEmail || "the person who invited you";
export const company = (): string => env.legalName || "ToffeePix";
export const phone = (): string => env.contactPhone;

const LINKS = [{ href: "/terms", label: "Terms" }, { href: "/privacy", label: "Privacy" }, { href: "/refund-policy", label: "Refunds" }, { href: "/contact", label: "Contact" }];

/** `extras` are shown under the section with the same title. */
export function LegalPage({ title, lead, sections, extras = {} }: { title: string; lead: string; sections: Section[]; extras?: Record<string, ReactNode> }) {
  return (
    <>
      <header className="border-b border-line"><div className="mx-auto flex h-16 max-w-[1080px] items-center justify-between px-5 sm:px-8"><Link href="/" aria-label="ToffeePix"><Wordmark /></Link><nav aria-label="Legal" className="flex flex-wrap justify-end gap-x-5 gap-y-1 text-sm">{LINKS.map((l) => <Link key={l.href} href={l.href} className="hover:underline">{l.label}</Link>)}</nav></div></header>
      <main className="mx-auto grid max-w-[1080px] gap-x-16 gap-y-10 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[220px_minmax(0,1fr)]">
        <div className="lg:col-span-2"><h1 className="caps text-[36px] sm:text-[52px]">{title}</h1><p className="mt-4 max-w-2xl text-lg text-soft">{lead}</p><p className="mt-3 text-sm text-muted">Preview version. Last changed {CHANGED}.</p></div>
        <nav aria-label="On this page" className="hidden lg:block"><ol className="nums sticky top-8 flex flex-col gap-2 text-sm">{sections.map((s, i) => <li key={s.title}><a href={`#s${i + 1}`} className="text-soft hover:text-ink hover:underline">{i + 1}. {s.title}</a></li>)}</ol></nav>
        <div className="flex max-w-2xl flex-col gap-10">
          {sections.map((s, i) => (
            <section key={s.title} id={`s${i + 1}`} aria-labelledby={`t${i + 1}`} className="scroll-mt-8">
              <h2 id={`t${i + 1}`} className="text-2xl">{s.title}</h2>
              {s.text.map((p) => <p key={p} className="mt-3">{p}</p>)}
              {s.list && <ul className="mt-3 list-disc space-y-1.5 pl-5">{s.list.map((l) => <li key={l}>{l}</li>)}</ul>}
              {extras[s.title]}
            </section>
          ))}
        </div>
      </main>
    </>
  );
}
