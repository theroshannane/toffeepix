"use client";

import { useCallback } from "react";
import { useEdits } from "@/client/use-edits";
import type { Thing, World } from "@/lib/world";

/** The world being edited. */
export function useWorldEdits(id: string, start: World) {
  const { value: world, change, ...rest } = useEdits<World>(`/worlds/${id}`, start);
  const changeThing = useCallback((thingId: string, edit: Partial<Thing>) => change((w) => ({ ...w, things: w.things.map((t) => (t.id === thingId ? { ...t, ...edit } : t)) }), `${thingId}:${Object.keys(edit).join()}`), [change]);
  return { world, change, changeThing, ...rest };
}
export type WorldEdits = ReturnType<typeof useWorldEdits>;
