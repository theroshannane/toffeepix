import { AudioLines, Blocks, Box, Clapperboard, FolderOpen, House, Images, LayoutTemplate, MessageSquareText, Settings, SquarePlus, UserRound, type LucideIcon } from "lucide-react";

export interface Tab { href: string; label: string }
export interface Place extends Tab {
  icon: LucideIcon;
  /** Shown in the phone's bottom bar. */
  first?: boolean;
  /** Pages that share this place, as tabs along the top. */
  tabs?: Tab[];
  /** Other pages that belong here. */
  also?: string[];
}

export const PLACES: Place[] = [
  { href: "/home", label: "Home", icon: House, first: true },
  { href: "/create", label: "Create", icon: SquarePlus, first: true, tabs: [{ href: "/create", label: "Picture or video" }, { href: "/motion", label: "Copy a movement" }] },
  { href: "/film", label: "Film", icon: Clapperboard, first: true },
  { href: "/sound", label: "Sound", icon: AudioLines },
  { href: "/designs", label: "Design", icon: LayoutTemplate },
  { href: "/objects", label: "3D", icon: Box, tabs: [{ href: "/objects", label: "Objects" }, { href: "/worlds", label: "Worlds" }] },
  { href: "/copilot", label: "Copilot", icon: MessageSquareText, also: ["/plans"], tabs: [{ href: "/copilot", label: "Copilot" }, { href: "/marketing", label: "Campaigns" }] },
  { href: "/workflows", label: "Automate", icon: Blocks, also: ["/runs"], tabs: [{ href: "/workflows", label: "Workflows" }, { href: "/agents", label: "Agents" }, { href: "/templates", label: "Templates" }] },
  { href: "/characters", label: "Kit", icon: UserRound, tabs: [{ href: "/characters", label: "Characters" }, { href: "/products", label: "Products" }, { href: "/looks", label: "Looks" }] },
  { href: "/projects", label: "Projects", icon: FolderOpen },
  { href: "/library", label: "Library", icon: Images, first: true },
];

export const SETTINGS: Place = { href: "/settings", label: "Settings", icon: Settings, tabs: [{ href: "/settings", label: "Settings" }, { href: "/team", label: "Team" }, { href: "/memory", label: "Memory" }, { href: "/developers", label: "Developers" }] };

const under = (path: string, href: string) => path === href || path.startsWith(`${href}/`);
export const isHere = (place: Place, path: string): boolean => [place.href, ...(place.also ?? []), ...(place.tabs ?? []).map((t) => t.href)].some((href) => under(path, href));
