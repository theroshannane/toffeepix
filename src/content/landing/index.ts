import type { LandingCategory, LandingPage } from "@/lib/landing";
import { IMAGE_PAGES } from "./image";
import { MORE_PAGES } from "./more";
import { VIDEO_PAGES } from "./video";

/** Every search page, one per real tool, model or guide. */
export const LANDING_PAGES: LandingPage[] = [...IMAGE_PAGES, ...VIDEO_PAGES, ...MORE_PAGES];

export const findLanding = (slug: string): LandingPage | undefined => LANDING_PAGES.find((p) => p.slug === slug);

export const CATEGORY_ORDER: LandingCategory[] = ["image", "video", "audio", "3d", "models", "guides"];

export const landingByCategory = (): [LandingCategory, LandingPage[]][] =>
  CATEGORY_ORDER.map((c) => [c, LANDING_PAGES.filter((p) => p.category === c)] as [LandingCategory, LandingPage[]]).filter(([, pages]) => pages.length > 0);
