"use client";

import { CircleAlert, LoaderCircle, X } from "lucide-react";
import { createContext, use, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { PLANS } from "@/lib/plans";

export const Spinner = ({ label = "Loading" }: { label?: string }) => <LoaderCircle size={18} className="animate-spin" role="status" aria-label={label} />;

/* ---------- Form field ---------- */

interface FieldProps { label: string; hint?: string; className?: string; children: (ids: { id: string; "aria-describedby"?: string }) => ReactNode }

export function Field({ label, hint, className, children }: FieldProps) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      {children({ id, ...(hint ? { "aria-describedby": `${id}-hint` } : {}) })}
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-[13px] text-muted">{hint}</p>}
    </div>
  );
}

/* ---------- One choice from a few ---------- */

interface ChoiceProps<T extends string> { label: string; value: T; onChange: (value: T) => void; options: { value: T; label: ReactNode; title?: string }[]; hideLabel?: boolean }

export function Choice<T extends string>({ label, value, onChange, options, hideLabel }: ChoiceProps<T>) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className={hideLabel ? "sr-only" : "mb-1.5 text-sm font-medium"}>{label}</legend>
      <div className="flex rounded-[12px] bg-raised p-1 ring-1 ring-line">
        {options.map((o) => (
          <label key={o.value} title={o.title} className="relative flex min-h-[38px] min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[9px] px-2 text-center text-sm font-medium text-muted transition-colors hover:text-ink has-checked:bg-hover has-checked:text-ink has-checked:shadow-[inset_0_1px_0_rgb(255_255_255/7%),0_1px_2px_rgb(0_0_0/40%)] has-focus-visible:outline-2 has-focus-visible:outline-accent">
            <input type="radio" name={name} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/* ---------- Dialog ---------- */

interface DialogProps { open: boolean; onClose: () => void; title: string; hideTitle?: boolean; wide?: boolean; children: ReactNode }

export function Dialog({ open, onClose, title, hideTitle, wide, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  if (!open) return null;
  return (
    <dialog ref={ref} aria-labelledby={titleId} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} className={`max-h-[92dvh] w-[calc(100vw-24px)] overflow-auto rounded-[20px] border border-line bg-surface p-0 text-ink shadow-lift ${wide ? "max-w-[1120px]" : "max-w-[520px]"}`}>
      <div className={hideTitle ? "" : "p-6 sm:p-7"}>
        <h2 id={titleId} className={hideTitle ? "sr-only" : "mb-4 pr-10 text-xl"}>{title}</h2>
        {children}
      </div>
      <button type="button" onClick={onClose} aria-label="Close" className="btn btn-quiet btn-icon glass absolute top-3 right-3 z-10"><X size={20} /></button>
    </dialog>
  );
}

/* ---------- Short messages ---------- */

interface Note { id: number; text: string; tone: "good" | "bad" }
const NotesContext = createContext<(text: string, tone?: Note["tone"]) => void>(() => undefined);
export const useSay = () => useContext(NotesContext);

export function Notes({ children }: { children: ReactNode }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const say = useCallback((text: string, tone: Note["tone"] = "good") => {
    if (!text) return; // The sign-up box already said it.
    const id = Date.now() + Math.random();
    setNotes((list) => [...list.slice(-2), { id, text, tone }]);
    setTimeout(() => setNotes((list) => list.filter((n) => n.id !== id)), tone === "bad" ? 7000 : 4000);
  }, []);
  return (
    <NotesContext value={say}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4 md:bottom-8">
        {notes.map((n) => <p key={n.id} className={`rise max-w-md rounded-full px-5 py-3 text-sm font-medium text-canvas shadow-lift ${n.tone === "bad" ? "bg-red-deep" : "bg-ink"}`}>{n.text}</p>)}
      </div>
    </NotesContext>
  );
}

/* ---------- Small pieces ---------- */

export function Problem({ children, onRetry }: { children: ReactNode; onRetry?: () => void }) {
  if (children === "" || children === null || children === undefined) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-red-wash px-4 py-3 text-sm text-red-deep">
      <CircleAlert size={18} className="shrink-0" /><span className="min-w-0 flex-1">{children}</span>
      {onRetry && <button type="button" onClick={onRetry} className="font-semibold underline underline-offset-4">Try again</button>}
    </div>
  );
}

/** Three example frames fanned out, for a place that has nothing in it yet. */
const FAN = [["/frames/01.webp", "-rotate-[9deg] translate-y-2"], ["/frames/03.webp", "z-10 -mx-5 scale-110"], ["/frames/04.webp", "rotate-[9deg] translate-y-2"]] as const;

export function Empty({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="light-table rounded-[20px] px-6 py-14 text-center">
      <div aria-hidden="true" className="mx-auto mb-7 flex w-fit items-center">
        {FAN.map(([src, at]) => <img key={src} src={src} alt="" loading="lazy" className={`h-24 w-[72px] rounded-xl object-cover ring-2 ring-canvas shadow-lift ${at}`} />)}
      </div>
      <h2 className="caps text-[22px] sm:text-[26px]">{title}</h2>
      <p className="mx-auto mt-2 max-w-sm text-soft">{children}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/** What something costs, and what will be left. */
/** True for a visitor without an account. Set by the studio shell. */
export const GuestContext = createContext(false);

export function Ticket({ credits, label, note, tone = "blue" }: { credits: number | null; label: string; note: string; tone?: "blue" | "violet" }) {
  const isGuest = use(GuestContext);
  const shown = isGuest && credits !== null ? (credits <= PLANS.free.credits ? `Free with the ${PLANS.free.credits} credits you get on sign-up` : `You get ${PLANS.free.credits} free credits on sign-up`) : note;
  return (
    <div className="ticket">
        <div className={`flex w-28 shrink-0 flex-col items-center justify-center py-3 ${tone === "violet" ? "bg-violet-wash text-violet-deep" : "bg-accent-wash text-accent-deep"}`}>
          <span className="display nums text-[28px] leading-none font-semibold">{credits ?? "..."}</span>
          <span className="mt-1 text-[12px] font-medium">{credits === 1 ? "credit" : "credits"}</span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center border-l-2 border-dashed border-field px-4 py-3">
          <p className="truncate text-sm font-medium">{label}</p>
          <p className="nums text-[13px] text-muted">{shown}</p>
        </div>
    </div>
  );
}
