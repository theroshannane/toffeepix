"use client";

import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, problem, type Film, type Job } from "@/client/api";
import { isActive, LIVE_MS, refreshWork, useNoticeEndings } from "@/client/hooks";
import { useSay } from "@/components/ui";
import { shotState, voiceFor, type FilmContent, type Shot, type ShotState } from "@/lib/film";

export type FilmEdit = Partial<Pick<FilmContent, "look" | "style" | "aspect" | "quality" | "voice" | "music" | "captions" | "keepSound" | "shots"> & { title: string }>;
export interface MakeOrder { what: "frames" | "takes" | "lines" | "music" | "cut"; shotIds?: string[]; total: number }

const applied = (film: Film, { title, ...change }: FilmEdit): Film => ({ ...film, title: title ?? film.title, content: { ...film.content, ...change } });

/** A film, and the two things you can do to it: edit it, and make parts of it. Both run one at a time, in order. */
export function useFilm(id: string) {
  const client = useQueryClient();
  const say = useSay();
  const key = ["film", id];
  const busy = useIsMutating({ mutationKey: key });
  const query = useQuery({ queryKey: key, queryFn: () => api<Film>(`/films/${id}`), refetchInterval: (q) => (busy === 0 && q.state.data?.jobs.some(isActive) ? LIVE_MS : false) });
  useNoticeEndings(query.data?.jobs);

  const shared = { mutationKey: key, scope: { id: key.join(":") }, onMutate: () => client.cancelQueries({ queryKey: key }) };
  // An older answer must not undo an edit that is still on its way.
  const keep = (film: Film) => { if (client.isMutating({ mutationKey: key }) <= 1) client.setQueryData(key, film); };
  const failed = (e: unknown) => { say(problem(e), "bad"); void client.invalidateQueries({ queryKey: key }); };

  const save = useMutation({ ...shared, mutationFn: (change: FilmEdit) => api<Film>(`/films/${id}`, { method: "PATCH", json: change }), onSuccess: (film) => { keep(film); void client.invalidateQueries({ queryKey: ["films"] }); }, onError: failed });
  const make = useMutation({ ...shared, mutationFn: (order: MakeOrder) => api<Film>(`/films/${id}/make`, { json: { ...order, idempotencyKey: crypto.randomUUID() } }), onSuccess: (film) => { keep(film); refreshWork(client); }, onError: failed });

  const edit = (change: FilmEdit) => {
    client.setQueryData<Film>(key, (film) => film && applied(film, change));
    save.mutate(change);
  };
  return { query, edit, make: make.mutate, making: make.isPending };
}

export interface ShotView { shot: Shot; number: string; voice: string; state: ShotState<Job> }

export const shotViews = (film: Film): ShotView[] => film.content.shots.map((shot, i) => {
  const voice = voiceFor(shot, film.content, film.voices);
  return { shot, number: String(i + 1).padStart(2, "0"), voice, state: shotState(shot, film.jobs, voice) };
});
