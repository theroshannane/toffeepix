"use client";

import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type FocusEvent, type PointerEvent } from "react";
import { isInGroup, MENU, type MenuGroup } from "./menu";

/** A small word on a card or menu item. Written out, so it never relies on colour alone. */
export function Tag({ text }: { text: string }) {
  const tone = text === "New" ? "bg-accent text-accent-ink"
    : text === "Open source" ? "bg-green-wash text-green-deep ring-1 ring-green/25"
    : text === "Top" ? "bg-violet-wash text-violet-deep ring-1 ring-violet/25"
    : text.startsWith("From") ? "bg-accent-wash text-accent-deep"
    : "bg-white/6 text-soft ring-1 ring-line";
  return <span className={`inline-flex h-[20px] items-center rounded-md px-1.5 text-[11px] font-semibold whitespace-nowrap ${tone}`}>{text}</span>;
}

const LINK = "flex h-9 items-center whitespace-nowrap rounded-[10px] px-3 text-[14.5px] font-medium transition-colors";
const tone = (here: boolean) => (here ? "bg-white/8 text-ink" : "text-soft hover:text-ink");
const CLOSE_DELAY_MS = 160;

function TopLink({ href, label, here }: { href: string; label: string; here: boolean }) {
  return <li><Link href={href} aria-current={here ? "page" : undefined} className={`${LINK} ${tone(here)}`}>{label}</Link></li>;
}

/** What a menu opens: picture cards on top, then the tools and the models by name. */
function Panel({ group, path, close }: { group: MenuGroup; path: string; close: () => void }) {
  interface Row { key: string; href: string; label: string; tag?: string; icon?: LucideIcon }
  const lists: { title: string; rows: Row[] }[] = [{ title: "Tools", rows: group.items.map((i) => ({ key: i.label, href: i.href, label: i.label, tag: i.tag, icon: i.icon })) }];
  if (group.models?.length) lists.push({ title: "Models", rows: group.models.map((m) => ({ key: m.href + m.label, href: m.href, label: m.label, tag: m.tag })) });
  return (
    <div className={`rounded-2xl border border-line bg-[#111114]/98 p-3 shadow-[0_24px_60px_-20px_rgb(0_0_0/90%)] backdrop-blur-xl ${group.tiles ? "w-[780px]" : lists.length > 1 ? "w-[560px]" : "w-[340px]"}`}>
      {group.tiles && (
        <ul className="grid grid-cols-4 gap-3 border-b border-line px-1 pt-1 pb-4">
          {group.tiles.map((t) => (
            <li key={t.label}>
              <Link href={t.href} onClick={close} className="group block text-center">
                <span className="block overflow-hidden rounded-xl ring-1 ring-line"><img src={t.src} alt="" loading="lazy" className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-105" /></span>
                <span className="mt-2 block text-[14px] font-medium text-ink">{t.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className={`grid gap-2 pt-3 ${lists.length > 1 ? "grid-cols-2" : ""}`}>
        {lists.map((list) => (
          <div key={list.title}>
            <p className="px-2.5 pb-1.5 text-[13px] text-muted">{list.title}</p>
            <ul>
              {list.rows.map((r) => {
                const isHere = path === r.href;
                return (
                  <li key={r.key}>
                    <Link href={r.href} onClick={close} aria-current={isHere ? "page" : undefined} className="flex min-h-[38px] items-center gap-3 rounded-[10px] px-2.5 text-[14.5px] text-ink transition-colors hover:bg-white/6">
                      {r.icon ? <r.icon size={17} strokeWidth={1.8} className="shrink-0 text-muted" aria-hidden="true" /> : <span className="size-1.5 shrink-0 rounded-full bg-muted" aria-hidden="true" />}
                      <span className="truncate">{r.label}</span>{r.tag && <Tag text={r.tag} />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * A dropdown of tools. A disclosure, not an app menu: the button says whether it is open, Tab moves through
 * the links, Escape closes it and returns to the button. A mouse can open it by resting on it.
 */
function Group({ group, path }: { group: MenuGroup; path: string }) {
  const [isOpen, setOpen] = useState(false);
  const panelId = useId();
  const box = useRef<HTMLLIElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // A mouse that rested on the button has opened it already, so its click must not close it again.
  const byHover = useRef(false);
  const here = isInGroup(group, path);

  useEffect(() => {
    if (!isOpen) return;
    const outside = (e: globalThis.PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [isOpen]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const hover = (open: boolean) => (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(timer.current);
    if (open) { if (!isOpen) byHover.current = true; setOpen(true); }
    else timer.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS);
  };
  const leave = (e: FocusEvent) => { if (!box.current?.contains(e.relatedTarget as Node | null)) setOpen(false); };

  return (
    <li ref={box} className="relative" onPointerEnter={hover(true)} onPointerLeave={hover(false)} onBlur={leave}>
      <button ref={button} type="button" aria-expanded={isOpen} aria-controls={panelId} onClick={() => { if (byHover.current) { byHover.current = false; setOpen(true); } else setOpen((open) => !open); }} className={`${LINK} ${tone(here || isOpen)}`}>
        {group.label}
      </button>
      <div id={panelId} hidden={!isOpen} className="menu-in absolute top-full left-0 z-40 pt-2">
        <Panel group={group} path={path} close={() => setOpen(false)} />
      </div>
    </li>
  );
}

/** The menu along the top, on screens wide enough for it. Phones keep the bar at the bottom. */
export function TopNav({ path, isGuest }: { path: string; isGuest: boolean }) {
  const home = isGuest ? "/" : "/home";
  return (
    <nav aria-label="Main" className="hidden lg:block">
      <ul className="flex items-center gap-0.5">
        <TopLink href={home} label="Home" here={path === home} />
        {MENU.map((group) => <Group key={group.label} group={group} path={path} />)}
        {!isGuest && <><TopLink href="/projects" label="Projects" here={path.startsWith("/projects")} /><TopLink href="/library" label="Library" here={path.startsWith("/library")} /></>}
      </ul>
    </nav>
  );
}
