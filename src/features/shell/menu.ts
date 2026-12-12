import { AudioLines, Blocks, Bot, Box, Clapperboard, Globe, LayoutGrid, LayoutTemplate, Megaphone, MessageSquareText, Move, Package, Palette, SquarePlus, UserRound, type LucideIcon } from "lucide-react";

export interface MenuItem { href: string; label: string; does: string; icon: LucideIcon; tag?: string }
export interface MenuGroup { label: string; items: MenuItem[]; also?: string[] }

/** The top bar's dropdowns. Each tool says in one line what it is for. */
export const MENU: MenuGroup[] = [
  {
    label: "Studios",
    items: [
      { href: "/create", label: "Pictures and video", does: "From a sentence or a photo you already have.", icon: SquarePlus },
      { href: "/motion", label: "Copy a movement", does: "Take the motion from one clip and give it to your picture.", icon: Move },
      { href: "/film", label: "Short films", does: "A shot list, then every shot, voice and the music.", icon: Clapperboard },
      { href: "/sound", label: "Voices, music and sound", does: "A voice-over, a jingle, or the sound of rain.", icon: AudioLines },
      { href: "/designs", label: "Posts", does: "Square, story and banner, with the words kept as words.", icon: LayoutTemplate },
      { href: "/objects", label: "3D objects", does: "A model you can turn around and download.", icon: Box, tag: "New" },
      { href: "/worlds", label: "Worlds", does: "A place to set a scene in.", icon: Globe, tag: "New" },
    ],
  },
  {
    label: "Automate",
    also: ["/runs", "/plans"],
    items: [
      { href: "/copilot", label: "Copilot", does: "Say what you need. It plans the pieces and prices them.", icon: MessageSquareText },
      { href: "/marketing", label: "Campaigns", does: "Every piece of a launch, planned from one brief.", icon: Megaphone },
      { href: "/workflows", label: "Workflows", does: "Make it once, then run it again with a spending limit.", icon: Blocks, tag: "New" },
      { href: "/agents", label: "Agents", does: "Helpers that do a job for you, within a spending limit.", icon: Bot, tag: "New" },
      { href: "/templates", label: "Templates", does: "Workflows ready to start from.", icon: LayoutGrid },
    ],
  },
  {
    label: "Kit",
    items: [
      { href: "/characters", label: "Characters", does: "A face to use again in pictures and films.", icon: UserRound },
      { href: "/products", label: "Products", does: "Photos of your product to use in every shot.", icon: Package },
      { href: "/looks", label: "Looks", does: "A style to use again.", icon: Palette },
    ],
  },
];

const under = (path: string, href: string) => path === href || path.startsWith(`${href}/`);
export const isInGroup = (group: MenuGroup, path: string): boolean => [...group.items.map((i) => i.href), ...(group.also ?? [])].some((href) => under(path, href));
