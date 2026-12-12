/** One quality score. They are kept apart on purpose: adding them up would hide the one that matters. */
export type MarkId = "technical" | "sound" | "visual" | "match" | "character" | "brand";
export interface Mark { id: MarkId; score: number; note: string; how: "measured" | "judged" }
export interface Review { at: string; marks: Mark[]; isPartial: boolean }

export const BEST = 5;
export const MARK_LABEL: Record<MarkId, string> = { technical: "Picture quality", sound: "Sound level", visual: "How it looks", match: "Matches what you asked", character: "Same person", brand: "Fits the brand" };
