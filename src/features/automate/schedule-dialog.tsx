"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, problem, type Workflow } from "@/client/api";
import { Choice, Dialog, Field, Problem, Spinner, useSay } from "@/components/ui";
import type { Schedule } from "@/lib/workflow";
import { areFilled, Inputs, startInputs } from "./inputs";
import { Limit, useFlowPrice } from "./run-dialog";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const zoneHere = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

export const saySchedule = (s: Schedule): string => `${s.every === "day" ? "Every day" : s.every === "week" ? `Every ${DAYS[s.weekday - 1]}` : `On day ${s.day} of every month`} at ${s.at}`;

/** Makes a workflow run by itself. */
export function ScheduleDialog({ flow, onClose, onSaved }: { flow: Workflow; onClose: () => void; onSaved: (flow: Workflow) => void }) {
  const say = useSay();
  const client = useQueryClient();
  const { data: price } = useFlowPrice(flow.steps, flow.id);
  const had = flow.schedule;
  const [when, setWhen] = useState({ every: had?.every ?? ("week" as Schedule["every"]), at: had?.at ?? "09:00", weekday: had?.weekday ?? 1, day: had?.day ?? 1 });
  const [inputs, setInputs] = useState(() => startInputs(flow.steps, had?.inputs));
  const [limit, setLimit] = useState<number | null>(had?.budget ?? null);
  const set = (next: Partial<typeof when>) => setWhen((w) => ({ ...w, ...next }));
  const save = useMutation({
    mutationFn: (off: boolean) => api<Workflow>(`/workflows/${flow.id}`, { method: "PATCH", json: { schedule: off ? null : { ...when, zone: zoneHere(), inputs, budget: limit ?? price?.suggested ?? 0 } } }),
    onSuccess: (saved, off) => { void client.invalidateQueries({ queryKey: ["workflows"] }); onSaved(saved); say(off ? "It will not run by itself any more" : "It will run by itself"); onClose(); },
  });
  return (
    <Dialog open onClose={onClose} title="Run by itself">
      <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); save.mutate(false); }}>
        <Choice<Schedule["every"]> label="How often" value={when.every} onChange={(every) => set({ every })} options={[{ value: "day", label: "Daily" }, { value: "week", label: "Weekly" }, { value: "month", label: "Monthly" }]} />
        <div className="grid grid-cols-2 gap-4">
          {when.every === "week" && <Field label="On">{(f) => <select {...f} className="input" value={when.weekday} onChange={(e) => set({ weekday: Number(e.target.value) })}>{DAYS.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}</select>}</Field>}
          {when.every === "month" && <Field label="On day">{(f) => <select {...f} className="input" value={when.day} onChange={(e) => set({ day: Number(e.target.value) })}>{Array.from({ length: 28 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select>}</Field>}
          <Field label="At" hint={zoneHere().replaceAll("_", " ")}>{(f) => <input {...f} type="time" required className="input" value={when.at} onChange={(e) => set({ at: e.target.value })} />}</Field>
        </div>
        <Inputs steps={flow.steps} value={inputs} onChange={setInputs} />
        <Limit value={limit ?? price?.suggested ?? 0} onChange={setLimit} price={price} />
        {save.isError && <Problem>{problem(save.error)}</Problem>}
        <div className="flex flex-wrap gap-2"><button type="submit" disabled={save.isPending || !areFilled(flow.steps, inputs)} className="btn btn-primary">{save.isPending && <Spinner label="Saving" />}{had ? "Save" : "Turn it on"}</button>{had && <button type="button" onClick={() => save.mutate(true)} disabled={save.isPending} className="btn btn-danger">Turn it off</button>}</div>
      </form>
    </Dialog>
  );
}
