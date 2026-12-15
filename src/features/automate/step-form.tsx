"use client";

import { ArrowLeft, ArrowRight, CircleAlert, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
import { useAgents, useLooks, useProjects } from "@/client/hooks";
import { Choice, Field } from "@/components/ui";
import { givesFile, givesOf, givesWords, listOf, STEPS, type Field as FieldDef, type Setting, type Step } from "@/lib/workflow";
import { STEP_ICON, toneOf } from "./step-look";

interface Props { step: Step; steps: readonly Step[]; problem?: string; price?: { credits: number; note: string }; onChange: (next: Partial<Step>, group?: string) => void; onMove: (by: 1 | -1) => void; onRemove: () => void }

/** Words, with one-tap names of the steps before it. */
function Words({ field, step, before, onSet }: { field: Extract<FieldDef, { type: "words" | "line" }>; step: Step; before: readonly Step[]; onSet: (v: Setting, group?: string) => void }) {
  const box = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  const value = String(step.set[field.key] ?? "");
  const sources = before.filter(givesWords);
  const insert = (id: string) => {
    const el = box.current;
    const [a, b] = [el?.selectionStart ?? value.length, el?.selectionEnd ?? value.length];
    onSet(`${value.slice(0, a)}{{${id}}}${value.slice(b)}`);
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(a + id.length + 4, a + id.length + 4); });
  };
  return (
    <div>
      <Field label={field.label} hint={field.hint}>{(ids) => field.type === "words"
        ? <textarea {...ids} ref={box} className="input text-[15px]" rows={field.rows ?? 3} maxLength={6000} value={value} placeholder={field.placeholder} onChange={(e) => onSet(e.target.value, field.key)} />
        : <input {...ids} ref={box} className="input text-[15px]" maxLength={500} value={value} placeholder={field.placeholder} onChange={(e) => onSet(e.target.value, field.key)} />}</Field>
      {sources.length > 0 && <div className="mt-2 flex flex-wrap items-center gap-1.5"><span className="text-[13px] text-muted">Put in</span>{sources.map((s) => <button key={s.id} type="button" onClick={() => insert(s.id)} className="rounded-full border border-field bg-surface px-2.5 py-1 text-[13px] font-medium transition-colors hover:border-accent hover:text-accent-deep">{s.name}</button>)}</div>}
    </div>
  );
}

function From({ field, step, before, onSet }: { field: Extract<FieldDef, { type: "from" }>; step: Step; before: readonly Step[]; onSet: (v: Setting) => void }) {
  const chosen = listOf(step.set[field.key]);
  const sources = before.filter((s) => givesFile(s, field.kinds));
  const toggle = (id: string) => onSet(field.many ? (chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]) : chosen.includes(id) ? "" : id);
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-medium">{field.label}</legend>
      {sources.length === 0 ? <p className="text-[13px] text-muted">No step before this one makes {field.kinds.length === 1 ? `a ${field.kinds[0] === "image" ? "picture" : field.kinds[0] === "audio" ? "sound" : "video"}` : "a file"} yet.</p>
        : <div className="flex flex-wrap gap-2">{sources.map((s) => { const Icon = STEP_ICON[s.kind]; return <label key={s.id} className="flex cursor-pointer items-center gap-2 rounded-xl border border-field px-3 py-2 text-sm font-medium transition-colors hover:border-white/25 has-checked:border-accent has-checked:bg-accent-wash has-checked:text-accent-deep has-focus-visible:outline-2 has-focus-visible:outline-accent"><input type="checkbox" className="sr-only" checked={chosen.includes(s.id)} onChange={() => toggle(s.id)} /><Icon size={16} />{s.name}</label>; })}</div>}
    </fieldset>
  );
}

function Saved({ field, value, onSet }: { field: Extract<FieldDef, { type: "agent" | "project" | "look" }>; value: string; onSet: (v: Setting) => void }) {
  const agents = useAgents().data;
  const projects = useProjects().data;
  const looks = useLooks().data;
  const list: { id: string; name: string }[] = (field.type === "agent" ? agents : field.type === "look" ? looks : projects) ?? [];
  const none = field.type === "agent" ? "Choose an agent" : field.type === "look" ? "No look" : "The run's own project";
  if (field.type === "look" && list.length === 0) return null;
  return <Field label={field.label}>{(ids) => <select {...ids} className="input text-[15px]" value={value} onChange={(e) => onSet(e.target.value)}><option value="">{none}</option>{list.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>}</Field>;
}

const FEW = 3;
function OneField({ field, step, before, onSet }: { field: FieldDef; step: Step; before: readonly Step[]; onSet: (v: Setting, group?: string) => void }) {
  const value = step.set[field.key];
  switch (field.type) {
    case "words": case "line": return <Words field={field} step={step} before={before} onSet={onSet} />;
    case "from": return <From field={field} step={step} before={before} onSet={onSet} />;
    case "choice": return field.options.length <= FEW && field.options.every((o) => o.label.length < 12)
      ? <Choice label={field.label} value={String(value ?? field.fallback)} onChange={onSet} options={field.options} />
      : <Field label={field.label}>{(ids) => <select {...ids} className="input text-[15px]" value={String(value ?? field.fallback)} onChange={(e) => onSet(e.target.value)}>{field.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>}</Field>;
    case "number": return <Field label={field.label}>{(ids) => <input {...ids} type="number" className="input nums text-[15px]" min={field.min} max={field.max} value={Number(value ?? field.fallback)} onChange={(e) => onSet(Math.min(field.max, Math.max(field.min, Number(e.target.value))), field.key)} />}</Field>;
    case "flag": return <label className="flex items-center gap-3 text-sm font-medium"><input type="checkbox" className="size-5 accent-accent" checked={value === true} onChange={(e) => onSet(e.target.checked)} />{field.label}</label>;
    default: return <Saved field={field} value={String(value ?? "")} onSet={onSet} />;
  }
}

/** Everything about one step. */
export function StepForm({ step, steps, problem, price, onChange, onMove, onRemove }: Props) {
  const type = STEPS[step.kind];
  const index = steps.findIndex((s) => s.id === step.id);
  const before = steps.slice(0, index);
  const Icon = STEP_ICON[step.kind];
  const gates = before.filter((s) => givesOf(s) === "choice");
  const set = (key: string) => (value: Setting, group?: string) => onChange({ set: { ...step.set, [key]: value } }, group && `${step.id}:${group}`);
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start gap-3">
        <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${toneOf(step.kind).chip}`}><Icon size={21} /></span>
        <div className="min-w-0 flex-1"><input aria-label="Name of this step" value={step.name} maxLength={60} onChange={(e) => onChange({ name: e.target.value }, `${step.id}:name`)} className="display -mx-2 -mt-1 w-full rounded-lg px-2 py-1 text-lg font-semibold hover:bg-paper focus:bg-surface" /><p className="text-[13px] text-muted">{type.name}. {type.about}.</p></div>
      </div>
      {problem && <p className="flex items-start gap-2 rounded-xl bg-red-wash px-3 py-2.5 text-sm text-red-deep"><CircleAlert size={17} className="mt-0.5 shrink-0" />{problem}</p>}
      {type.fields.map((field) => <OneField key={field.key} field={field} step={step} before={before} onSet={set(field.key)} />)}
      {step.kind === "send" && <p className="text-[13px] text-muted">The other app gets the words and links to the files that work for a day. Put {"\"Ask me first\""} before this if you want a say.</p>}
      {step.kind === "agent" && <p className="text-[13px] text-muted"><Link href="/agents" className="font-medium text-accent-deep underline underline-offset-4">See what each agent does</Link></p>}
      {gates.length > 0 && <Field label="When to run it">{(ids) => <select {...ids} className="input text-[15px]" value={step.when ? `${step.when.step}:${step.when.is}` : ""} onChange={(e) => { const [s, is] = e.target.value.split(":"); onChange({ when: s ? { step: s, is: is as "yes" | "no" } : undefined }); }}><option value="">Always</option>{gates.flatMap((g) => (["yes", "no"] as const).map((is) => <option key={`${g.id}${is}`} value={`${g.id}:${is}`}>{`Only if "${g.name}" says ${is}`}</option>))}</select>}</Field>}
      {!["text-in", "file-in", "approve", "if"].includes(step.kind) && <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-0.5 size-5 accent-accent" checked={step.optional === true} onChange={(e) => onChange({ optional: e.target.checked })} /><span><span className="font-medium">Carry on if this goes wrong</span></span></label>}
      {price && price.credits > 0 && <p className="nums rounded-xl bg-paper px-3 py-2.5 text-[13px] text-soft">About {price.credits} {price.credits === 1 ? "credit" : "credits"}{price.note && `, with ${price.note}`}</p>}
      <div className="flex flex-wrap items-center gap-1 border-t pt-4"><button type="button" onClick={() => onMove(-1)} disabled={index === 0} className="btn btn-quiet btn-small"><ArrowLeft size={16} />Earlier</button><button type="button" onClick={() => onMove(1)} disabled={index === steps.length - 1} className="btn btn-quiet btn-small">Later<ArrowRight size={16} /></button><button type="button" onClick={onRemove} className="btn btn-danger btn-small ml-auto"><Trash2 size={16} />Remove</button></div>
    </div>
  );
}
