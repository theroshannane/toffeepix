import { AudioLines, Blocks, Bot, Box, Clapperboard, Film, Globe, Image as ImageIcon, LayoutGrid, LayoutTemplate, Megaphone, MessageSquareText, Mic, Move, Music, Package, Palette, UserRound, type LucideIcon } from "lucide-react";
import { MODELS, type Kind } from "@/lib/models";

export interface MenuItem { href: string; label: string; does: string; icon: LucideIcon; tag?: string }
/** A large picture card along the top of a menu. */
export interface MenuTile { href: string; label: string; src: string }
/** A model the menu links to, opening its studio with that model chosen. */
export interface MenuModel { href: string; label: string; tag?: string }
export interface MenuGroup { label: string; items: MenuItem[]; tiles?: MenuTile[]; models?: MenuModel[]; also?: string[] }

/** The models people can pick by name for one kind of work, open-source ones marked. */
function modelsOf(kind: Kind, href: (id: string) => string): MenuModel[] {
  return MODELS.filter((m) => m.kind === kind && !m.tool && !m.id.startsWith("sample"))
    .map((m) => ({ href: href(m.id), label: m.name, ...(m.open ? { tag: "Open source" } : m.quality === "premium" ? { tag: "Top" } : {}) }));
}

/** Opens the Sound studio set to what one audio model makes, at its quality. */
function soundLink(id: string): string {
  const model = MODELS.find((m) => m.id === id);
  return `/sound?use=${model?.use ?? "voice"}${model?.quality === "premium" ? "&quality=premium" : ""}`;
}

/** The top bar's dropdowns. Each tool says in one line what it is for. */
export const MENU: MenuGroup[] = [
  {
    label: "Image",
    also: ["/looks", "/characters", "/products"],
    tiles: [
      { href: "/create?kind=image", label: "Create image", src: "/frames/03.webp" },
      { href: "/products", label: "Product shots", src: "/frames/01.webp" },
      { href: "/characters", label: "Characters", src: "/frames/04.webp" },
      { href: "/looks", label: "Looks", src: "/frames/06.webp" },
    ],
    items: [
      { href: "/create?kind=image", label: "Create image", does: "From a sentence or a photo you already have.", icon: ImageIcon },
      { href: "/products", label: "Products", does: "Photos of your product to use in every shot.", icon: Package },
      { href: "/characters", label: "Characters", does: "A face to use again in pictures and films.", icon: UserRound },
      { href: "/looks", label: "Looks", does: "A style to use again.", icon: Palette },
    ],
    models: modelsOf("image", (id) => `/create?kind=image&model=${id}`),
  },
  {
    label: "Video",
    also: ["/motion", "/film", "/worlds", "/objects"],
    tiles: [
      { href: "/create?kind=video", label: "Create video", src: "/frames/05.webp" },
      { href: "/film", label: "Short films", src: "/frames/02.webp" },
      { href: "/motion", label: "Copy a movement", src: "/frames/04.webp" },
      { href: "/worlds", label: "Worlds", src: "/frames/06.webp" },
    ],
    items: [
      { href: "/create?kind=video", label: "Create video", does: "From a sentence, or make a photo move.", icon: Clapperboard },
      { href: "/film", label: "Short films", does: "A shot list, then every shot, voice and the music.", icon: Film },
      { href: "/motion", label: "Copy a movement", does: "Take the motion from one clip and give it to your picture.", icon: Move },
      { href: "/objects", label: "3D objects", does: "A model you can turn around and download.", icon: Box, tag: "New" },
      { href: "/worlds", label: "Worlds", does: "A place to set a scene in.", icon: Globe, tag: "New" },
    ],
    models: modelsOf("video", (id) => `/create?kind=video&model=${id}`),
  },
  {
    label: "Audio",
    items: [
      { href: "/sound?use=voice", label: "Voice-over", does: "Any script, read in a voice you choose.", icon: Mic },
      { href: "/sound?use=music", label: "Music", does: "A jingle or a bed of music, up to 2 minutes.", icon: Music },
      { href: "/sound?use=sound", label: "Sound effects", does: "The sound of rain, a door, a crowd.", icon: AudioLines },
    ],
    models: modelsOf("audio", soundLink),
  },
  {
    label: "Design",
    items: [
      { href: "/designs", label: "Posts", does: "Square, story and banner, with the words kept as words.", icon: LayoutTemplate },
      { href: "/marketing", label: "Campaigns", does: "Every piece of a launch, planned from one brief.", icon: Megaphone },
    ],
  },
  {
    label: "Automate",
    also: ["/runs", "/plans"],
    items: [
      { href: "/copilot", label: "Copilot", does: "Say what you need. It plans the pieces and prices them.", icon: MessageSquareText },
      { href: "/workflows", label: "Workflows", does: "Make it once, then run it again with a spending limit.", icon: Blocks, tag: "New" },
      { href: "/agents", label: "Agents", does: "Helpers that do a job for you, within a spending limit.", icon: Bot, tag: "New" },
      { href: "/templates", label: "Templates", does: "Workflows ready to start from.", icon: LayoutGrid },
    ],
  },
];

const under = (path: string, href: string) => { const bare = href.split("?")[0]!; return path === bare || path.startsWith(`${bare}/`); };
/** Links that only preset a studio (they carry ?kind= or ?model=) do not claim the page as their own. */
export const isInGroup = (group: MenuGroup, path: string): boolean => [...group.items.map((i) => i.href), ...(group.also ?? [])].filter((href) => !href.includes("?")).some((href) => under(path, href));
