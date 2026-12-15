/** A visitor's answer about Google Analytics, kept in their own browser. */
export type AnalyticsChoice = "yes" | "no";

export const CHOICE_KEY = "toffeepix-analytics";
/** Sent by the privacy page so the question is asked again. */
export const ASK_AGAIN = "toffeepix-analytics-ask";

/** A Google Analytics 4 measurement ID, such as G-ABC123XYZ. */
export const isMeasurementId = (value: string): boolean => /^G-[A-Z0-9]{4,16}$/.test(value);

export const readChoice = (raw: string | null): AnalyticsChoice | null => (raw === "yes" || raw === "no" ? raw : null);

export const tagUrl = (id: string): string => `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;

/** Names of the cookies Google Analytics sets, so saying no can remove them. */
export const isAnalyticsCookie = (name: string): boolean => name === "_ga" || name.startsWith("_ga_");
