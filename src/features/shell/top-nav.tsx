"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type FocusEvent, type PointerEvent } from "react";
import { isInGroup, MENU, type MenuGroup } from "./menu";

/** A small word on a card or menu item. Written out, so it never relies on colour alone. */
export function Tag({ text }: { text: string }) {
  const tone = text === "New" ? "bg-violet-wash text-violet-deep" : text.startsWith("From") ? "bg-blue-wash text-blue-deep" : "bg-paper text-soft ring-1 ring-line";
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-wide ${tone}`}>{text}</span>;
}

const LINK = "flex min-h-[44px] items-center gap-1 whitespace-nowrap rounded-full px-3.5 text-[14.5px] font-medium transition-colors";
const tone = (here: boolean) => (here ? "bg-blue-wash text-blue-deep" : "text-soft hover:bg-[#f1f4f8] hover:text-ink");
const CLOSE_DELAY_MS = 160;

function TopLink({ href, label, here }: { href: string; label: string; here: boolean }) {
  return <li><Link href={href} aria-current={here ? "page" : undefined} className={`${LINK} ${tone(here)}`}>{label}</Link></li>;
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
  const isWide = group.items.length > 4;

  return (
    <li ref={box} className="relative" onPointerEnter={hover(true)} onPointerLeave={hover(false)} onBlur={leave}>
      <button ref={button} type="button" aria-expanded={isOpen} aria-controls={panelId} onClick={() => { if (byHover.current) { byHover.current = false; setOpen(true); } else setOpen((open) => !open); }} className={`${LINK} ${tone(here || isOpen)}`}>
        {group.label}<ChevronDown size={16} aria-hidden="true" className={`transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>
      <div id={panelId} hidden={!isOpen} className={`menu-in absolute top-full left-0 z-40 pt-2 ${isWide ? "w-[620px]" : "w-[340px]"}`}>
        <ul className={`grid gap-1 rounded-3xl border border-line bg-white p-2 shadow-lift ${isWide ? "grid-cols-2" : ""}`}>
          {group.items.map((item) => {
            const isHere = path === item.href || path.startsWith(`${item.href}/`);
            return (
              <li key={item.href}>
                <Link href={item.href} onClick={() => setOpen(false)} aria-current={isHere ? "page" : undefined} className={`group flex min-h-[64px] items-start gap-3 rounded-2xl p-3 transition-colors ${isHere ? "bg-blue-wash" : "hover:bg-paper"}`}>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-white text-soft group-hover:text-blue-deep" aria-hidden="true"><item.icon size={19} strokeWidth={1.8} /></span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 font-medium text-ink">{item.label}{item.tag && <Tag text={item.tag} />}</span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-soft">{item.does}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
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
        <TopLink href={home} label="Home" here={path === "/home"} />
        {MENU.map((group) => <Group key={group.label} group={group} path={path} />)}
        {isGuest
          ? <TopLink href="/pricing" label="Pricing" here={false} />
          : <><TopLink href="/projects" label="Projects" here={path.startsWith("/projects")} /><TopLink href="/library" label="Library" here={path.startsWith("/library")} /></>}
      </ul>
    </nav>
  );
}
