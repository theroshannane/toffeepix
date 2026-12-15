"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Clapperboard, ImagePlus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState, type FormEvent } from "react";
import { api, fileUrl, problem, type Character, type CharacterDetail } from "@/client/api";
import { useCharacter } from "@/client/hooks";
import { Field, Problem, Spinner, useSay } from "@/components/ui";
import { ReferencePicker } from "@/features/create/reference-picker";
import { ContactSheet, SheetSkeleton } from "@/features/gallery/contact-sheet";
import { framesFromJobs } from "@/features/gallery/frames";
import { VoiceSelect } from "@/features/sound/voice-select";
import { PortraitMaker } from "./portrait-maker";

type Form = Pick<Character, "name" | "identity" | "appearance" | "clothing" | "manner" | "voice" | "references">;
const BLANK: Form = { name: "", identity: "invented", appearance: "", clothing: "", manner: "", voice: "", references: [] };
const MAX_PICTURES = 4;

const WHO: { value: Form["identity"]; label: string; note: string }[] = [
  { value: "invented", label: "Made up", note: "Nobody real" },
  { value: "me", label: "Me", note: "My own face" },
  { value: "agreed", label: "Someone who said yes", note: "A real person" },
];
const PROMISE = {
  me: "This is me, and I am happy to be shown in pictures and video made with AI.",
  agreed: "This person agreed to be shown in pictures and video made with AI. I can prove it, and I will not use their likeness to mislead or harm anyone.",
};

export function CharacterPage({ id }: { id: string }) {
  const { data, isError, error } = useCharacter(id);
  if (isError) return <Problem>{problem(error)}</Problem>;
  if (!data) return <SheetSkeleton />;
  return <CharacterEditor key={data.id} person={data} />;
}

function Pictures({ ids, name }: { ids: string[]; name: string }) {
  const [main, ...rest] = ids;
  return (
    <div className="light-table rounded-[26px] p-3">
      <div className="aspect-[4/5] overflow-hidden rounded-[18px] bg-surface">
        {main
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={fileUrl(main, 1200)} alt={name ? `${name}, main picture` : "Main picture"} className="size-full object-cover" />
          : <p className="grid size-full place-items-center px-8 text-center text-muted">No picture yet. One clear face, looking at the camera, works best.</p>}
      </div>
      {rest.length > 0 && (
        <ul className="mt-2.5 grid grid-cols-3 gap-2.5">{rest.map((id, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <li key={id} className="aspect-square overflow-hidden rounded-2xl"><img src={fileUrl(id, 320)} alt={`Picture ${i + 2}`} className="size-full object-cover" /></li>
        ))}</ul>
      )}
    </div>
  );
}

export function CharacterEditor({ person }: { person: CharacterDetail | null }) {
  const router = useRouter();
  const client = useQueryClient();
  const say = useSay();
  const [form, setForm] = useState<Form>(person ?? BLANK);
  const [promised, setPromised] = useState(false);
  const [asking, setAsking] = useState(false);
  const set = (change: Partial<Form>) => setForm((f) => ({ ...f, ...change }));
  const addPicture = useCallback((assetId: string) => setForm((f) => ({ ...f, references: [assetId, ...f.references.filter((r) => r !== assetId)].slice(0, MAX_PICTURES) })), []);

  const hasConsent = form.identity === "invented" || (person?.identity === form.identity && person.consentAt !== null);
  const { name, identity, appearance, clothing, manner, voice, references } = form;
  const save = useMutation({
    mutationFn: () => api<{ id: string }>(person ? `/characters/${person.id}` : "/characters", { method: person ? "PUT" : "POST", json: { name, identity, appearance, clothing, manner, voice, references, consent: hasConsent || promised } }),
    onSuccess: ({ id }) => {
      for (const key of ["characters", "character"]) void client.invalidateQueries({ queryKey: [key] });
      say("Saved");
      if (!person) router.push(`/characters/${id}`);
    },
  });
  const remove = useMutation({ mutationFn: () => api(`/characters/${person!.id}`, { method: "DELETE" }), onSuccess: () => { void client.invalidateQueries({ queryKey: ["characters"] }); router.push("/characters"); }, onError: (e) => say(problem(e), "bad") });
  const submit = (e: FormEvent) => { e.preventDefault(); save.mutate(); };
  const words = (key: "appearance" | "clothing" | "manner", label: string, hint: string, rows: number) => <Field label={label}>{(ids) => <textarea {...ids} className="input" rows={rows} maxLength={key === "appearance" ? 1200 : 400} value={form[key]} placeholder={hint} onChange={(e) => set({ [key]: e.target.value })} />}</Field>;

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-[30px] sm:text-[38px]">{person ? person.name : "New character"}</h1>
        {person && <div className="flex flex-wrap gap-2"><Link href={`/create?character=${person.id}`} className="btn btn-plain"><ImagePlus size={18} />Put in a picture</Link><Link href={`/film?character=${person.id}`} className="btn btn-plain"><Clapperboard size={18} />Put in a film</Link></div>}
      </div>
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[380px_minmax(0,1fr)] lg:gap-12">
        <div className="flex flex-col gap-4 lg:sticky lg:top-[84px]">
          <Pictures ids={references} name={name} />
          <ReferencePicker ids={references} max={MAX_PICTURES} onChange={(next) => set({ references: next })} hint="Up to four pictures of the same person. The first one leads." />
          {identity === "invented" && <PortraitMaker name={name} appearance={appearance} clothing={clothing} onMade={addPicture} />}
        </div>
        <form onSubmit={submit} className="flex max-w-2xl flex-col gap-5">
          <Field label="Name">{(ids) => <input {...ids} className="input" required maxLength={60} value={name} onChange={(e) => set({ name: e.target.value })} />}</Field>
          <fieldset><legend className="mb-1.5 text-sm font-medium">Who is this?</legend>
            <div className="grid gap-2 sm:grid-cols-3">{WHO.map((w) => (
              <label key={w.value} className="flex cursor-pointer flex-col rounded-2xl border border-line px-4 py-3 transition-colors hover:border-field has-checked:border-accent has-checked:bg-accent-wash has-focus-visible:outline-2 has-focus-visible:outline-accent">
                <input type="radio" name="identity" value={w.value} checked={identity === w.value} onChange={() => { set({ identity: w.value }); setPromised(false); }} className="sr-only" />
                <span className="font-medium">{w.label}</span><span className="text-[13px] text-soft">{w.note}</span>
              </label>
            ))}</div>
          </fieldset>
          {identity !== "invented" && (hasConsent
            ? <p className="rounded-2xl bg-green-wash px-4 py-3 text-sm text-green-deep">You confirmed this on {new Date(person!.consentAt!).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}.</p>
            : <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-paper px-4 py-3 text-sm"><input type="checkbox" className="mt-0.5 size-[18px] shrink-0 accent-accent" checked={promised} onChange={(e) => setPromised(e.target.checked)} /><span>{PROMISE[identity]}</span></label>)}
          {words("appearance", "How they look", "Woman in her sixties, short silver hair, warm brown skin, laughter lines, round glasses", 4)}
          {words("clothing", "What they usually wear", "A mustard linen shirt", 2)}
          {words("manner", "How they carry themselves", "Unhurried, quick to smile", 2)}
          <VoiceSelect label="Voice" value={voice} onChange={(id) => set({ voice: id })} none="No voice" />
          {save.isError && <Problem>{problem(save.error)}</Problem>}
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" disabled={!name.trim() || save.isPending || (!hasConsent && !promised)} className="btn btn-primary">{save.isPending && <Spinner label="Saving" />}Save character</button>
            {person && (asking
              ? <span className="flex items-center gap-1 text-sm">Delete {person.name}?<button type="button" className="btn btn-danger btn-small" onClick={() => remove.mutate()} disabled={remove.isPending}>Delete</button><button type="button" className="btn btn-quiet btn-small" onClick={() => setAsking(false)}>Keep</button></span>
              : <button type="button" className="btn btn-danger" onClick={() => setAsking(true)}><Trash2 size={17} />Delete</button>)}
          </div>
        </form>
      </div>
      {person && person.jobs.length > 0 && <section aria-labelledby="seen" className="mt-16"><h2 id="seen" className="mb-4 text-2xl">Where {person.name} has been</h2><ContactSheet frames={framesFromJobs(person.jobs)} /></section>}
    </>
  );
}
