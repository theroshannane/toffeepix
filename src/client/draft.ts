"use client";

/**
 * Keeps what a visitor typed while Google signs them in, since that takes them off the page.
 * Only plain text boxes inside the page are kept, never the sign-up box, emails or passwords.
 */
const KEY = "uci:draft";
const MOST_AGE_MS = 30 * 60_000;
const BOXES = "main textarea, main input[type=text], main input:not([type])";

interface Draft { path: string; at: number; fields: { label: string; value: string }[] }
type Box = HTMLInputElement | HTMLTextAreaElement;

const labelOf = (el: Box): string => el.getAttribute("aria-label") ?? el.labels?.[0]?.textContent?.trim() ?? "";
const pageBoxes = (): Box[] => [...document.querySelectorAll<Box>(BOXES)].filter((el) => !el.closest("dialog, [role=dialog]"));

export function keepDraft(): void {
  const fields = pageBoxes().map((el) => ({ label: labelOf(el), value: el.value })).filter((f) => f.label !== "" && f.value.trim() !== "").slice(0, 20);
  if (fields.length > 0) sessionStorage.setItem(KEY, JSON.stringify({ path: window.location.pathname, at: Date.now(), fields } satisfies Draft));
}

/** Puts a kept draft back into the same boxes on the same page. True when something came back. */
export function takeDraft(): boolean {
  const raw = sessionStorage.getItem(KEY);
  if (!raw) return false;
  sessionStorage.removeItem(KEY);
  let draft: Draft;
  try { draft = JSON.parse(raw) as Draft; } catch { return false; }
  if (draft.path !== window.location.pathname || Date.now() - draft.at > MOST_AGE_MS) return false;
  const boxes = pageBoxes();
  let isBack = false;
  for (const field of draft.fields) {
    const box = boxes.find((el) => labelOf(el) === field.label && el.value === "");
    if (!box) continue;
    // React keeps its own copy of the value, so set it the way typing does.
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(box), "value")?.set?.call(box, field.value.slice(0, 4000));
    box.dispatchEvent(new Event("input", { bubbles: true }));
    isBack = true;
  }
  return isBack;
}
