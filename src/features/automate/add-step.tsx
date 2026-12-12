"use client";

import { Dialog } from "@/components/ui";
import { STEP_KINDS, STEPS, type StepKind } from "@/lib/workflow";
import { STEP_ICON, toneOf } from "./step-look";

const GROUPS = ["Start", "Make", "Decide", "Finish"] as const;
const SAID: Record<(typeof GROUPS)[number], string> = { Start: "Where it begins", Make: "What it makes", Decide: "What it decides", Finish: "Where it ends up" };

/** Everything a step can be. */
export function AddStep({ onPick, onClose }: { onPick: (kind: StepKind) => void; onClose: () => void }) {
  return (
    <Dialog open wide onClose={onClose} title="Add a step">
      <div className="grid gap-x-8 gap-y-7 sm:grid-cols-2">
        {GROUPS.map((group) => (
          <section key={group} aria-labelledby={`add-${group}`}>
            <h3 id={`add-${group}`} className="mb-2 text-sm text-muted">{SAID[group]}</h3>
            <ul className="-mx-3">{STEP_KINDS.filter((k) => STEPS[k].group === group).map((kind) => { const Icon = STEP_ICON[kind]; return <li key={kind}><button type="button" onClick={() => onPick(kind)} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition-colors hover:bg-paper"><span className={`grid size-10 shrink-0 place-items-center rounded-xl ${toneOf(kind).chip}`}><Icon size={19} /></span><span className="min-w-0"><span className="block font-medium">{STEPS[kind].name}</span><span className="block text-[13px] text-muted">{STEPS[kind].about}</span></span></button></li>; })}</ul>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
