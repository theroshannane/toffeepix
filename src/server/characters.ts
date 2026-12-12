import { and, eq, inArray, isNull } from "drizzle-orm";
import { schema, type Executor } from "./db/client";
import { AppError } from "./errors";

const { assets, characters } = schema;
export type Character = typeof characters.$inferSelect;

/** The most people one picture can keep straight. */
export const MAX_CAST = 2;
const REFERENCES = { image: 4, video: 1 } as const;

/** The characters asked for, in order, with only the pictures that still exist. */
export async function cast(db: Executor, workspaceId: string, ids: readonly string[]): Promise<Character[]> {
  if (ids.length === 0) return [];
  const rows = await db.select().from(characters).where(and(inArray(characters.id, [...ids]), eq(characters.workspaceId, workspaceId)));
  if (rows.length !== new Set(ids).size) throw new AppError("NOT_FOUND", "Character not found");
  const wanted = rows.flatMap((r) => r.references);
  const alive = wanted.length === 0 ? [] : await db.select({ id: assets.id }).from(assets).where(and(inArray(assets.id, wanted), eq(assets.workspaceId, workspaceId), isNull(assets.deletedAt)));
  const exists = new Set(alive.map((a) => a.id));
  return [...new Set(ids)].map((id) => rows.find((r) => r.id === id)!).map((c) => ({ ...c, references: c.references.filter((r) => exists.has(r)) }));
}

const sentence = (text: string) => { const t = text.trim().replace(/\s+/g, " "); return t === "" || /[.!?]$/.test(t) ? t : `${t}.`; };

/** What one character looks like, in words. */
export function describe(c: Character): string {
  return [sentence(c.appearance), c.clothing.trim() ? sentence(`Wearing ${c.clothing.trim().replace(/^wearing\s+/i, "")}, unless told otherwise`) : "", sentence(c.manner)].filter(Boolean).join(" ");
}

export interface Directed { references: string[]; sent?: string }

/** Adds the cast to a request: their pictures, and directions to keep each face the same. */
export function direct(prompt: string, people: readonly Character[], own: readonly string[], kind: "image" | "video"): Directed {
  if (people.length === 0) return { references: [...own] };
  const room = REFERENCES[kind];
  // The person's own pictures come first for a video, where the only picture is the opening frame.
  const forCast = Math.max(0, kind === "video" ? room - own.length : Math.min(room, Math.max(people.length, room - own.length)));
  const each = Math.max(1, Math.floor(forCast / people.length));
  let next = kind === "video" ? own.length : 0;
  const lines: string[] = [];
  const pictures: string[] = [];
  for (const person of people) {
    const theirs = person.references.slice(0, Math.min(each, forCast - pictures.length));
    const from = next + 1;
    next += theirs.length;
    pictures.push(...theirs);
    const where = theirs.length === 0 ? "" : theirs.length === 1 ? `Reference picture ${from} shows ${person.name}. ` : `Reference pictures ${from} to ${next} show ${person.name}. `;
    const keep = theirs.length === 0 ? "" : ` Keep ${person.name}'s face, hair, skin tone, age and build exactly the same.`;
    lines.push(`${where}${person.name}: ${describe(person) || "as shown."}${keep}`);
  }
  const references = kind === "video" ? [...own, ...pictures] : [...pictures, ...own];
  return { references: [...new Set(references)].slice(0, room), sent: `${prompt}\n\n${lines.join("\n")}` };
}
