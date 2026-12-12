"use client";

import { useAssets } from "@/client/hooks";
import { Field } from "@/components/ui";
import { ReferencePicker } from "@/features/create/reference-picker";
import { inputsOf, type FileKind, type Step, type Value } from "@/lib/workflow";

const MOST_FILES = 4;

function FileInput({ step, ids, onChange }: { step: Step; ids: string[]; onChange: (ids: string[]) => void }) {
  const kind = (step.set.kind ?? "image") as FileKind;
  const { data } = useAssets(`&kind=${kind}`);
  if (kind === "image") return <div><p className="mb-1.5 text-sm font-medium">{step.name}</p><ReferencePicker ids={ids} max={MOST_FILES} onChange={onChange} hint="Choose a picture" /></div>;
  return (
    <Field label={step.name} hint={data?.length === 0 ? `You have no ${kind === "audio" ? "sounds" : "videos"} yet. Add one in the library first.` : undefined}>
      {(f) => <select {...f} className="input" value={ids[0] ?? ""} onChange={(e) => onChange(e.target.value ? [e.target.value] : [])}><option value="">Choose one</option>{data?.map((a) => <option key={a.id} value={a.id}>{a.title || "Untitled"}</option>)}</select>}
    </Field>
  );
}

export const startInputs = (steps: readonly Step[], had: Record<string, Value> = {}): Record<string, Value> => Object.fromEntries(inputsOf(steps).map((s) => [s.id, had[s.id] ?? (s.kind === "text-in" ? { text: String(s.set.value ?? "") } : { files: [] })]));
export const areFilled = (steps: readonly Step[], inputs: Record<string, Value>): boolean => inputsOf(steps).every((s) => (s.kind === "text-in" ? (inputs[s.id]?.text ?? "").trim() !== "" : (inputs[s.id]?.files ?? []).length > 0));

/** What a workflow asks for each time it runs. */
export function Inputs({ steps, value, onChange }: { steps: readonly Step[]; value: Record<string, Value>; onChange: (next: Record<string, Value>) => void }) {
  return inputsOf(steps).map((step) => step.kind === "text-in"
    ? <Field key={step.id} label={step.name}>{(f) => <textarea {...f} className="input" rows={2} maxLength={4000} value={value[step.id]?.text ?? ""} placeholder={String(step.set.example ?? "")} onChange={(e) => onChange({ ...value, [step.id]: { text: e.target.value } })} />}</Field>
    : <FileInput key={step.id} step={step} ids={value[step.id]?.files ?? []} onChange={(files) => onChange({ ...value, [step.id]: { files } })} />);
}
