"use client";

import { ChartColumn, ChevronsUpDown, Ellipsis } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { takeDraft } from "@/client/draft";
import { isActive, useJobs, useMe, useTeam } from "@/client/hooks";
import { Logo } from "@/components/logo";
import { Dialog, GuestContext, Spinner, useSay } from "@/components/ui";
import { isHere, PLACES, SETTINGS, type Place } from "./places";
import { SubTabs } from "./sub-tabs";
import { TopNav } from "./top-nav";
import { switchTo } from "@/client/space";
import { JoinDialog, openJoin } from "@/features/account/join-dialog";

/** One place in the phone's bottom bar. */
function NavLink({ item, path }: { item: Place; path: string }) {
  const here = isHere(item, path);
  const Icon = item.icon;
  return (
    <Link href={item.href} aria-current={here ? "page" : undefined} className={`group flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[12px] font-medium transition-colors ${here ? "text-blue-deep" : "text-muted hover:text-ink"}`}>
      <span className={`grid h-8 w-12 place-items-center rounded-full transition-colors ${here ? "bg-blue-wash" : "group-hover:bg-[#f1f4f8]"}`}><Icon size={21} strokeWidth={here ? 2.2 : 1.8} /></span>
      {item.label}
    </Link>
  );
}

/** On a phone the bottom bar holds four places. The rest open from here. */
function More({ items, path }: { items: Place[]; path: string }) {
  const [openOn, setOpenOn] = useState<string | null>(null);
  const here = items.some((item) => isHere(item, path));
  return (
    <>
      <button type="button" onClick={() => setOpenOn(path)} aria-haspopup="dialog" className={`flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[12px] font-medium ${here ? "text-blue-deep" : "text-muted"}`}>
        <span className={`grid h-8 w-12 place-items-center rounded-full ${here ? "bg-blue-wash" : ""}`}><Ellipsis size={21} /></span>More
      </button>
      <Dialog open={openOn === path} onClose={() => setOpenOn(null)} title="More">
        <ul className="grid grid-cols-2 gap-2">{items.map(({ href, label, icon: Icon }) => <li key={href}><Link href={href} onClick={() => setOpenOn(null)} className="flex min-h-[56px] items-center gap-3 rounded-2xl border border-line px-4 font-medium hover:bg-paper"><Icon size={20} className="text-muted" />{label}</Link></li>)}</ul>
      </Dialog>
    </>
  );
}

function Credits() {
  const { data } = useMe();
  return (
    <Link href="/billing" className="nums flex min-h-[44px] items-center gap-1.5 rounded-full border border-line bg-white px-4 text-sm font-medium transition-colors hover:border-field hover:bg-paper">
      <strong className="font-semibold">{data?.balance ?? "..."}</strong><span className="text-muted">credits</span>
    </Link>
  );
}

/** Which workspace the person is in, for someone in more than one. */
function Space() {
  const { data } = useTeam();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState("");
  if (!data || data.spaces.length < 2) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className="flex min-h-[44px] min-w-0 max-w-[46vw] items-center gap-2 rounded-full border border-line bg-white pr-3 pl-1.5 text-sm font-medium hover:bg-paper sm:max-w-[240px]">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink text-[13px] text-white" aria-hidden="true">{data.workspace.name.slice(0, 1).toUpperCase()}</span>
        <span className="truncate">{data.workspace.name}</span><ChevronsUpDown size={15} className="shrink-0 text-muted" aria-hidden="true" />
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Workspaces">
        <ul className="grid gap-2">
          {data.spaces.map((s) => (
            <li key={s.id}><button type="button" disabled={s.isCurrent || busy !== ""} onClick={() => { setBusy(s.id); void switchTo(s.id).catch(() => setBusy("")); }} aria-current={s.isCurrent ? "true" : undefined} className={`flex min-h-[56px] w-full items-center gap-3 rounded-2xl border px-4 text-left ${s.isCurrent ? "border-blue bg-blue-wash" : "border-line hover:bg-paper"}`}>
              <span className="flex-1 truncate font-medium">{s.name}</span>{busy === s.id ? <Spinner label="Moving" /> : <span className="text-[13px] text-muted">{s.isCurrent ? "Here now" : s.isPersonal ? "Just you" : s.role}</span>}
            </button></li>
          ))}
        </ul>
        <Link href="/team" onClick={() => setOpen(false)} className="btn btn-quiet mt-4 -ml-3">People and invites</Link>
      </Dialog>
    </>
  );
}

function Running() {
  const { data } = useJobs("&status=active");
  const active = data?.filter(isActive).length ?? 0;
  if (active === 0) return null;
  return <Link href="/create" className="flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-blue-wash px-4 text-sm font-medium text-blue-deep"><Spinner label="Working" />{active}<span className="max-xl:sr-only">in progress</span></Link>;
}

/** What a visitor sees where a member sees their credits. */
function Door() {
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" className="btn btn-quiet" onClick={() => openJoin("in")}>Sign in</button>
      <button type="button" className="btn btn-primary" onClick={() => openJoin("up")}>Sign up free</button>
    </div>
  );
}

/** Pages that hold someone's own work, left out for a visitor. */
const OWN = new Set(["/projects", "/library"]);

interface ShellProps { children: ReactNode; isAdmin: boolean; isGuest?: boolean; needsInvite?: boolean; hasGoogle?: boolean }

/** After a Google sign-in, puts back what the person had typed before they left. */
function useDraftBack(isGuest: boolean) {
  const say = useSay();
  useEffect(() => {
    if (isGuest) return;
    const timer = setTimeout(() => { if (takeDraft()) say("You're in. What you typed is still here. Press the button again to make it."); }, 700);
    return () => clearTimeout(timer);
  }, [isGuest, say]);
}

export function Shell({ children, isAdmin, isGuest = false, needsInvite = false, hasGoogle = false }: ShellProps) {
  const path = usePathname();
  useDraftBack(isGuest);
  const extra: Place[] = isGuest ? [] : [...(isAdmin ? [{ href: "/admin", label: "Numbers", icon: ChartColumn }] : []), SETTINGS];
  const places = isGuest ? PLACES.filter((p) => !OWN.has(p.href)).map((p) => (p.href === "/home" ? { ...p, href: "/" } : p)) : PLACES;
  const home = isGuest ? "/" : "/home";
  return (
    <GuestContext value={isGuest}>
    <div className="min-h-dvh">
      <a href="#main" className="btn btn-primary fixed top-2 left-2 z-50 -translate-y-20 focus:translate-y-0">Skip to content</a>
      <header className="glass sticky top-0 z-30 border-b border-line/70">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-3 px-4 sm:px-6">
          <Link href={home} aria-label="ToffeePix home" className="flex shrink-0 items-center gap-2 rounded-full pr-2 font-semibold tracking-tight"><Logo /><span className="max-sm:sr-only">ToffeePix</span></Link>
          <TopNav path={path} isGuest={isGuest} />
          <div className="ml-auto flex min-w-0 items-center gap-2">
            {isGuest ? <Door /> : <><Space /><Running /><Credits /></>}
            {extra.map(({ href, label, icon: Icon }) => {
              const here = path === href || path.startsWith(`${href}/`) || (href === "/settings" && SETTINGS.tabs?.some((t) => path.startsWith(t.href)));
              return <Link key={href} href={href} aria-label={label} title={label} aria-current={here ? "page" : undefined} className={`hidden h-11 w-11 shrink-0 place-items-center rounded-full transition-colors lg:grid ${here ? "bg-blue-wash text-blue-deep" : "text-soft hover:bg-[#f1f4f8] hover:text-ink"}`}><Icon size={20} aria-hidden="true" /></Link>;
            })}
          </div>
        </div>
      </header>
      <nav aria-label="Main" className="glass fixed inset-x-0 bottom-0 z-40 flex border-t px-1 pb-[env(safe-area-inset-bottom)] lg:hidden">
        {places.filter((item) => item.first).map((item) => <NavLink key={item.href} item={item} path={path} />)}
        <More items={[...places.filter((item) => !item.first), ...extra]} path={path} />
      </nav>
      <main id="main" className="mx-auto max-w-[1360px] px-4 pt-4 pb-32 sm:px-8 lg:pb-20"><SubTabs places={[...places, SETTINGS]} path={path} />{children}</main>
      {isGuest && <JoinDialog needsInvite={needsInvite} hasGoogle={hasGoogle} />}
    </div>
    </GuestContext>
  );
}

export function PageHead({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-[30px] sm:text-[38px]">{title}</h1>{children && <p className="mt-2 max-w-xl text-muted">{children}</p>}</div>
      {action}
    </div>
  );
}
