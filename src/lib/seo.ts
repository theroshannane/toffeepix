import type { Metadata } from "next";

export const SITE_NAME = "ToffeePix";
export const SOURCE_URL = "https://github.com/theroshannane/toffeepix";
export const OG_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: "ToffeePix: AI images, video and adverts, priced before you press make" };

interface PageSeo { title: string; description: string }

/** Search titles and snippets for every public page. Titles stay under 60 characters with " · ToffeePix" added. */
export const PAGES: Record<string, PageSeo> = {
  "/": { title: "ToffeePix: AI images, video and ads, priced up front", description: "Make AI images, video, voice, music and whole ad campaigns. See the credits before you press make, and pay nothing when a model fails." },
  "/pricing": { title: "Pricing: pay per credit, failed work is free", description: "Start with 25 free credits, no card. Plans from Rs 599 for 30 days, credit packs that last a year, and nothing renews by itself." },
  "/create": { title: "Image and video studio, priced up front", description: "Make images and short videos from a prompt. ToffeePix picks a model that fits your settings and shows the credits before anything is made." },
  "/motion": { title: "Copy a movement onto a photo", description: "Upload a photo of a person and a video of a movement. The person in your picture moves the same way, with the price shown first." },
  "/film": { title: "Short film studio, shot by shot", description: "Turn an idea into a short film one shot at a time. Pick a style like documentary, travel film or luxury advert and approve each shot." },
  "/sound": { title: "Voice, music and sound studio", description: "Make voiceovers with one or two speakers, music tracks and sound effects from a few words. Choose from dozens of voices." },
  "/designs": { title: "Editable posts, stories and banners", description: "Get a whole set of posts, stories, banners or slides written and laid out in your colours. Every word and picture stays editable." },
  "/objects": { title: "3D object studio: a model from a photo", description: "Make a 3D object from a picture, several views of it, or a few words. Turn it around, download it as a GLB file, or place it in a world." },
  "/worlds": { title: "AI 3D world builder for matching scenes", description: "Describe a place or show a photo or floor plan. Walk around it, move things, change the hour, and every picture you take matches." },
  "/marketing": { title: "Campaign planner: one brief, every piece", description: "Plan who to talk to and what to say, then get the pictures and video for it. It uses only the facts you give and makes none up." },
  "/copilot": { title: "AI creative copilot: plan, price, approve", description: "Describe the job. Copilot breaks it into pieces, picks the models and shows the total price. Change what you like, then approve." },
  "/workflows": { title: "Automate AI image and video workflows", description: "Join steps together and run them again whenever you like, or on a timetable. Anything that costs credits has a limit you choose." },
  "/agents": { title: "AI agents for creative work", description: "Each agent knows one job. Give it a task and it works through it, asking you before it spends any credits." },
  "/templates": { title: "Free AI workflow, agent and style templates", description: "Borrow workflows, agents and looks other people have shared. Taking one gives you your own copy to change." },
  "/characters": { title: "Characters: one face in every shot", description: "Save a face once and use it in any picture or film, so the same character looks the same everywhere." },
  "/products": { title: "Product kit: one photo, every shot", description: "One photo of what you sell becomes a whole set of product shots for your shop, adverts and social posts." },
  "/looks": { title: "Save an AI image style and reuse it", description: "Save a way of lighting and colouring once, then use it on any picture or video so your work keeps one look." },
  "/tools": { title: "Free AI tools for images, video, voice and 3D", description: "Every ToffeePix tool and AI model in one place, with real prices in credits. Start with free credits, no card, and see each price before you make." },
  "/terms": { title: "Terms", description: "The rules for using ToffeePix, in plain words: credits, what you own, what you may not make, and how to reach us." },
  "/privacy": { title: "Privacy", description: "What ToffeePix keeps, why, who else sees it, how long it stays, and how to delete it." },
  "/refund-policy": { title: "Refund and cancellation policy", description: "Plans and credit packs do not renew. Payments are not refunded, failed work returns its credits, and mistakes are put right." },
  "/contact": { title: "Contact", description: "How to reach the people who run ToffeePix about a result, a payment or your account." },
};

/** Title, snippet, canonical address and share card for a public page. */
/** Search and share details for any public page: its own title, description and address. */
export function metadataFor({ path, title, description }: { path: string; title: string; description: string }): Metadata {
  const isHome = path === "/";
  const shareTitle = isHome ? title : `${title} · ${SITE_NAME}`;
  return {
    title: isHome ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: SITE_NAME, url: path, title: shareTitle, description, images: [OG_IMAGE], locale: "en_IN" },
    twitter: { card: "summary_large_image", title: shareTitle, description, images: [OG_IMAGE.url] },
  };
}

export function pageMetadata(path: keyof typeof PAGES): Metadata {
  const page = PAGES[path];
  if (!page) throw new Error(`No search details for ${path}`);
  return metadataFor({ path, ...page });
}
