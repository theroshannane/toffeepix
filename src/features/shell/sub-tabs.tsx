import Link from "next/link";
import type { Place } from "./places";

/** Tabs along the top, for places that hold more than one page. Only on the pages the tabs open. */
export function SubTabs({ places, path }: { places: Place[]; path: string }) {
  const tabs = places.find((p) => p.tabs?.some((t) => t.href === path))?.tabs;
  if (!tabs) return null;
  return (
    <nav aria-label="In this section" className="-mx-3 mb-6 overflow-x-auto px-3 sm:mx-0 sm:px-0">
      <ul className="flex w-max gap-1 rounded-xl bg-raised p-1 ring-1 ring-line">
        {tabs.map((t) => <li key={t.href}><Link href={t.href} aria-current={t.href === path ? "page" : undefined} className="flex min-h-[36px] items-center rounded-[9px] px-4 text-sm font-medium text-muted transition-colors hover:text-ink aria-[current=page]:bg-hover aria-[current=page]:text-ink">{t.label}</Link></li>)}
      </ul>
    </nav>
  );
}
