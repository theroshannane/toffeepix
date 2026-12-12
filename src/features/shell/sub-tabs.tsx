import Link from "next/link";
import type { Place } from "./places";

/** Tabs along the top, for places that hold more than one page. Only on the pages the tabs open. */
export function SubTabs({ places, path }: { places: Place[]; path: string }) {
  const tabs = places.find((p) => p.tabs?.some((t) => t.href === path))?.tabs;
  if (!tabs) return null;
  return (
    <nav aria-label="In this section" className="-mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex w-max gap-1 rounded-full bg-[#eef2f7] p-1">
        {tabs.map((t) => <li key={t.href}><Link href={t.href} aria-current={t.href === path ? "page" : undefined} className="flex min-h-[38px] items-center rounded-full px-4 text-sm font-medium text-[#475467] transition-colors hover:text-ink aria-[current=page]:bg-white aria-[current=page]:text-ink aria-[current=page]:shadow-rest">{t.label}</Link></li>)}
      </ul>
    </nav>
  );
}
