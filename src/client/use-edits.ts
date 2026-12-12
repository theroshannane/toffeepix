"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSay } from "@/components/ui";
import { api, problem } from "./api";

const SAVE_AFTER_MS = 900;
const MOST_STEPS = 60;
/** Changes of the same sort this close together, such as a slider being dragged, undo as one. */
const SAME_STEP_MS = 900;

export interface Edits<T> {
  value: T;
  /** `group` names a sort of change, so a run of them undoes in one step. */
  change: (edit: (now: T) => T, group?: string) => void;
  /** Takes a copy from the server. Nothing needs saving. */
  replace: (next: T) => void;
  undo: () => void;
  canUndo: boolean;
  isSaved: boolean;
  /** Saves now, if there is anything to save. */
  save: () => Promise<void>;
}

/** Something being edited. Every change saves itself a moment later, and can be undone. */
export function useEdits<T>(path: string, start: T): Edits<T> {
  const say = useSay();
  const [value, setValue] = useState(start);
  const [past, setPast] = useState<T[]>([]);
  const [isSaved, setSaved] = useState(true);
  const now = useRef(start);
  const dirty = useRef<{ content: T } | null>(null);
  const last = useRef<{ group: string; at: number } | null>(null);

  const save = useCallback(async () => {
    const waiting = dirty.current;
    if (!waiting) return;
    dirty.current = null;
    try {
      await api(path, { method: "PUT", json: waiting });
      if (!dirty.current) setSaved(true);
    } catch (error) {
      dirty.current ??= waiting;
      say(`Not saved. ${problem(error)}`, "bad");
    }
  }, [path, say]);

  useEffect(() => {
    if (isSaved) return;
    const timer = setTimeout(() => void save(), SAVE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [value, isSaved, save]);

  // Leaving the page saves straight away.
  useEffect(() => () => { void save(); }, [save]);

  const put = useCallback((next: T) => { now.current = next; dirty.current = { content: next }; setValue(next); setSaved(false); }, []);

  const change = useCallback((edit: (n: T) => T, group?: string) => {
    const before = now.current;
    const next = edit(before);
    if (next === before) return;
    const isSame = group !== undefined && last.current?.group === group && Date.now() - last.current.at < SAME_STEP_MS;
    last.current = group === undefined ? null : { group, at: Date.now() };
    if (!isSame) setPast((list) => [...list.slice(-(MOST_STEPS - 1)), before]);
    put(next);
  }, [put]);

  const undo = useCallback(() => { const back = past.at(-1); if (back === undefined) return; last.current = null; setPast(past.slice(0, -1)); put(back); }, [past, put]);
  const replace = useCallback((next: T) => { now.current = next; dirty.current = null; last.current = null; setPast([]); setSaved(true); setValue(next); }, []);
  return { value, change, replace, undo, canUndo: past.length > 0, isSaved, save };
}
