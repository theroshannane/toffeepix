import type { Aspect, Quality } from "@/lib/models";

export const QUALITY_LABEL: Record<Quality, string> = { economy: "Draft", standard: "Standard", premium: "Best" };
export const QUALITY_HINT: Record<Quality, string> = { economy: "Fast and cheap, for trying ideas", standard: "Good for most work", premium: "For final pieces" };
export const ASPECT_LABEL: Record<Aspect, string> = { "1:1": "Square", "4:5": "Portrait", "9:16": "Story", "16:9": "Wide", "4:3": "Classic" };
