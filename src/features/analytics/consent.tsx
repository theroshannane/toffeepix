"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ASK_AGAIN, CHOICE_KEY, isAnalyticsCookie, readChoice, tagUrl, type AnalyticsChoice } from "@/lib/analytics";

declare global {
  interface Window { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void }
}

/** Storage can be blocked (private mode, strict settings). Then the visitor is simply asked each visit. */
function saved(): AnalyticsChoice | null {
  try { return readChoice(window.localStorage.getItem(CHOICE_KEY)); } catch { return null; }
}

function remember(choice: AnalyticsChoice | null): void {
  try {
    if (choice) window.localStorage.setItem(CHOICE_KEY, choice);
    else window.localStorage.removeItem(CHOICE_KEY);
  } catch { /* nothing kept; asked again next visit */ }
}

/** Loads Google's tag once. Advertising features stay off. */
function start(id: string): void {
  if (window.gtag) { window.gtag("consent", "update", { analytics_storage: "granted" }); return; }
  window.dataLayer = window.dataLayer ?? [];
  // gtag reads the arguments object itself, so it must be pushed as is.
  // eslint-disable-next-line prefer-rest-params
  window.gtag = function gtag() { window.dataLayer!.push(arguments); };
  window.gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
  window.gtag("js", new Date());
  window.gtag("config", id, { allow_google_signals: false, allow_ad_personalization_signals: false });
  const script = document.createElement("script");
  script.async = true;
  script.src = tagUrl(id);
  document.head.appendChild(script);
}

/** Saying no after a yes: tell the tag, and remove its cookies from this site. */
function stop(): void {
  window.gtag?.("consent", "update", { analytics_storage: "denied" });
  const site = window.location.hostname.replace(/^www\./, "");
  for (const name of document.cookie.split(";").map((c) => (c.split("=")[0] ?? "").trim()).filter(isAnalyticsCookie)) {
    for (const domain of ["", `; domain=.${site}`]) document.cookie = `${name}=; max-age=0; path=/${domain}`;
  }
}

/** Asks once whether Google Analytics may count the visit. Nothing loads until the answer is yes. */
export function AnalyticsConsent({ id }: { id: string }) {
  // undefined until the browser has been read, so the question never flashes for someone who already answered.
  const [choice, setChoice] = useState<AnalyticsChoice | null | undefined>(undefined);

  useEffect(() => {
    const answer = saved();
    setChoice(answer);
    if (answer === "yes") start(id);
    const askAgain = () => setChoice(null);
    window.addEventListener(ASK_AGAIN, askAgain);
    return () => window.removeEventListener(ASK_AGAIN, askAgain);
  }, [id]);

  const answer = (next: AnalyticsChoice) => {
    remember(next);
    setChoice(next);
    if (next === "yes") start(id);
    else stop();
  };

  if (choice !== null) return null;
  return (
    <section aria-label="Analytics choice" className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-xl flex-col gap-3 rounded-2xl border border-line bg-raised p-4 shadow-[0_18px_40px_-12px_rgb(0_0_0_/_70%)] sm:flex-row sm:items-center sm:gap-4">
      <p className="text-sm text-soft">
        May we count your visit with Google Analytics? It sets a cookie so we can see which pages help. No adverts. <Link href="/privacy#s5" className="text-ink underline underline-offset-2">Privacy</Link>
      </p>
      <div className="flex shrink-0 gap-2">
        <button type="button" className="btn btn-plain" onClick={() => answer("no")}>No thanks</button>
        <button type="button" className="btn btn-primary" onClick={() => answer("yes")}>Allow</button>
      </div>
    </section>
  );
}

/** On the privacy page: forget the answer and ask again. */
export function ChangeAnalyticsChoice() {
  return (
    <button type="button" className="btn btn-plain mt-4" onClick={() => { remember(null); window.dispatchEvent(new Event(ASK_AGAIN)); }}>
      Change your analytics choice
    </button>
  );
}
