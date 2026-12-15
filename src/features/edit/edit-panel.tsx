"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, AudioLines } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type RefObject } from "react";
import { api, problem, type Asset, type EditPrice, type Job } from "@/client/api";
import { refreshWork, useMe } from "@/client/hooks";
import { Choice, Field, Problem, Spinner, Ticket, useSay } from "@/components/ui";
import { AspectPicker } from "@/features/create/aspect-picker";
import { SoundPicker } from "@/features/sound/sound-picker";
import type { Aspect } from "@/lib/models";
import { TOOLS, type Tool } from "@/lib/tools";
import { TOOL_ICON } from "./icons";
import type { MaskHandle } from "./mask-painter";
import { NotEnoughCredits } from "@/features/account/not-enough-credits";

interface ListProps { kind: "image" | "video"; assetId: string; onPick: (tool: Tool) => void; onLeave: () => void }

/** Every way to change this kind of file. */
export function ToolList({ kind, assetId, onPick, onLeave }: ListProps) {
  return (
    <div>
      <button type="button" onClick={onLeave} className="btn btn-quiet btn-small -ml-3.5"><ArrowLeft size={17} />Back</button>
      <h3 className="display mt-1 mb-3 text-xl font-semibold">Edit</h3>
      <ul className="flex flex-col">
        {TOOLS.filter((t) => t.source === kind).map((tool) => {
          const Icon = TOOL_ICON[tool.id]!;
          const inside = <><span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-wash text-accent-deep"><Icon size={19} /></span><span className="min-w-0"><span className="block font-medium">{tool.name}</span><span className="block text-[13px] leading-snug text-muted">{tool.about}</span></span></>;
          const look = "flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-paper";
          return <li key={tool.id}>{tool.id === "motion" ? <Link href={`/motion?ref=${assetId}`} className={look}>{inside}</Link> : <button type="button" onClick={() => onPick(tool)} className={look}>{inside}</button>}</li>;
        })}
      </ul>
    </div>
  );
}

interface FormProps { asset: Asset; tool: Tool; mask: RefObject<MaskHandle | null>; hasMask: boolean; onBack: () => void; onDone: () => void }

export function ToolForm({ asset, tool, mask, hasMask, onBack, onDone }: FormProps) {
  const client = useQueryClient();
  const say = useSay();
  const { data: me } = useMe();
  const [words, setWords] = useState("");
  const [aspect, setAspect] = useState<Aspect>(() => tool.shapes?.find((a) => a !== "1:1") ?? "16:9");
  const [seconds, setSeconds] = useState(tool.seconds?.[0] ?? 0);
  const [voice, setVoice] = useState<Asset | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const attempt = useRef<string | null>(null);

  const shape = { tool: tool.id, assetId: asset.id, ...(tool.shapes ? { aspect } : {}), ...(seconds ? { seconds } : {}), ...(voice ? { otherId: voice.id } : {}) };
  const price = useQuery({ queryKey: ["edit-price", shape, me?.balance], queryFn: () => api<EditPrice>("/edits/price", { json: shape }), placeholderData: keepPreviousData, retry: false });

  const make = useMutation({
    mutationFn: async () => {
      attempt.current ??= crypto.randomUUID();
      let maskId: string | undefined;
      if (tool.needs === "mask") {
        const painted = await mask.current?.read();
        if (!painted) throw new Error("Brush over the part to change.");
        const form = new FormData();
        form.set("file", new File([painted], "mask.png", { type: "image/png" }));
        form.set("helper", "1");
        maskId = (await api<Asset>("/assets", { form })).id;
      }
      return api<Job>("/edits", { json: { ...shape, words, agreed, ...(maskId ? { maskId } : {}), idempotencyKey: attempt.current } });
    },
    onSuccess: () => { refreshWork(client); say("Making the new version. The first one stays."); onDone(); },
    onError: () => { attempt.current = null; },
  });

  const missing = (tool.words?.needed && words.trim().length < 2) || (tool.needs === "mask" && !hasMask) || (tool.needs === "audio" && !voice) || (tool.agree !== undefined && !agreed);
  const cost = price.data;
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (!missing && cost?.enough) make.mutate(); }}>
      <div>
        <button type="button" onClick={onBack} className="btn btn-quiet btn-small -ml-3.5"><ArrowLeft size={17} />All edits</button>
        <h3 className="display mt-1 text-xl font-semibold">{tool.name}</h3>
        <p className="mt-1 text-sm text-muted">{tool.needs === "mask" ? "Brush over the part on the picture, then say what should be there." : tool.about}</p>
      </div>
      {tool.words && (
        <div>
          <Field label={tool.words.label}>{(ids) => <textarea {...ids} className="input" rows={3} maxLength={2000} value={words} placeholder={tool.words!.placeholder} onChange={(e) => { attempt.current = null; setWords(e.target.value); }} />}</Field>
          {tool.words.ideas && <div className="mt-2 flex flex-wrap gap-1.5">{tool.words.ideas.map((idea) => <button key={idea} type="button" onClick={() => { attempt.current = null; setWords(idea); }} className="rounded-full border border-line px-3 py-1.5 text-[13px] hover:border-field hover:bg-paper">{idea}</button>)}</div>}
        </div>
      )}
      {tool.shapes && <AspectPicker value={aspect} options={[...tool.shapes]} onChange={(a) => { attempt.current = null; setAspect(a); }} />}
      {tool.seconds && <Choice label="How much longer" value={String(seconds)} onChange={(v) => { attempt.current = null; setSeconds(Number(v)); }} options={tool.seconds.map((s) => ({ value: String(s), label: `${s} s` }))} />}
      {tool.needs === "audio" && <button type="button" onClick={() => setChoosing(true)} className="btn btn-plain justify-start"><AudioLines size={18} /><span className="truncate">{voice ? voice.title : "Choose a voice"}</span></button>}
      {tool.agree && <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-paper px-4 py-3 text-sm"><input type="checkbox" className="mt-0.5 size-[18px] shrink-0 accent-accent" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /><span>{tool.agree}</span></label>}
      <p className="text-[13px] text-muted">{tool.limit}</p>
      {price.isError ? <Problem>{problem(price.error)}</Problem> : <Ticket credits={cost?.credits ?? null} label={cost?.model ?? "Working out the price"} note={!cost ? "One moment" : cost.enough ? `Leaves you ${cost.balance - cost.credits} of ${cost.balance}` : `You have ${cost.balance}`} />}
      {make.isError && <Problem>{problem(make.error)}</Problem>}
      {cost && !cost.enough ? <NotEnoughCredits need={cost.credits} have={cost.balance} />
        : <button type="submit" disabled={missing || !cost || price.isError || make.isPending} className="btn btn-primary min-h-[50px] text-base">{make.isPending && <Spinner label="Starting" />}Make it</button>}
      {choosing && <SoundPicker title="Choose a voice" onPick={(audio) => { attempt.current = null; setVoice(audio); setChoosing(false); }} onClose={() => setChoosing(false)} />}
    </form>
  );
}
