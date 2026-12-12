import type { StyleId } from "@/lib/film";

/** A little colour script for each style: shadow, middle, light. */
const PALETTE: Record<StyleId, [string, string, string]> = {
  documentary: ["#4a5548", "#a89a7f", "#e6e0d2"],
  commercial: ["#2f8fd8", "#ffd25e", "#ffffff"],
  travel: ["#1f5f7a", "#f0a347", "#fde9c4"],
  fashion: ["#1b1b1f", "#b9b3ad", "#d4374a"],
  luxury: ["#17110d", "#7a4b23", "#e0b877"],
  thriller: ["#0b1418", "#24505c", "#c9d6d2"],
  scifi: ["#0e1b2c", "#128a94", "#f08a3c"],
  music: ["#2a0a4a", "#ff3d81", "#31e0ff"],
  corporate: ["#33506b", "#9db4c7", "#f3f6f8"],
};

export function ColourScript({ style, className = "" }: { style: StyleId; className?: string }) {
  const [dark, middle, light] = PALETTE[style];
  return <span aria-hidden="true" className={`block overflow-hidden rounded-md ${className}`} style={{ background: `linear-gradient(100deg, ${dark} 0 34%, ${middle} 34% 70%, ${light} 70%)` }} />;
}
