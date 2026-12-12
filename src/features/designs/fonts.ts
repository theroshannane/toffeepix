import { Anton, Baloo_2, Fraunces, Inter, Lora, Mukta, Playfair_Display, Poppins, Space_Grotesk } from "next/font/google";
import type { FontId } from "@/lib/design";

// Only the design pages load these, and a file is fetched only when a page is drawn with it.
const inter = Inter({ subsets: ["latin"], display: "swap", preload: false });
const poppins = Poppins({ subsets: ["latin", "devanagari"], weight: ["400", "600"], display: "swap", preload: false });
const fraunces = Fraunces({ subsets: ["latin"], display: "swap", preload: false });
const anton = Anton({ subsets: ["latin"], weight: "400", display: "swap", preload: false });
const playfair = Playfair_Display({ subsets: ["latin"], display: "swap", preload: false });
const lora = Lora({ subsets: ["latin"], display: "swap", preload: false });
const baloo = Baloo_2({ subsets: ["latin", "devanagari"], display: "swap", preload: false });
const mukta = Mukta({ subsets: ["latin", "devanagari"], weight: ["400", "600"], display: "swap", preload: false });
const grotesk = Space_Grotesk({ subsets: ["latin"], display: "swap", preload: false });

const END = "system-ui, 'Noto Sans Devanagari', sans-serif";
const family = (font: { style: { fontFamily: string } }) => `${font.style.fontFamily}, ${END}`;

/** The typefaces behind each pair. A pair without Hindi letters borrows Poppins or Mukta for them. */
export const FAMILY: Record<FontId, { display: string; body: string }> = {
  clean: { display: family(poppins), body: `${inter.style.fontFamily}, ${family(mukta)}` },
  editorial: { display: `${fraunces.style.fontFamily}, ${family(poppins)}`, body: `${inter.style.fontFamily}, ${family(mukta)}` },
  loud: { display: `${anton.style.fontFamily}, ${family(baloo)}`, body: `${inter.style.fontFamily}, ${family(mukta)}` },
  classic: { display: `${playfair.style.fontFamily}, ${family(poppins)}`, body: `${lora.style.fontFamily}, ${family(mukta)}` },
  round: { display: family(baloo), body: family(mukta) },
  technical: { display: `${grotesk.style.fontFamily}, ${family(poppins)}`, body: `${inter.style.fontFamily}, ${family(mukta)}` },
};

const ready = new Map<FontId, Promise<unknown>>();
export function fontsReady(id: FontId): Promise<unknown> {
  const going = ready.get(id) ?? Promise.all([`600 40px ${FAMILY[id].display}`, `400 40px ${FAMILY[id].body}`, `600 40px ${FAMILY[id].body}`].map((f) => document.fonts.load(f, "Aaअ₹"))).catch(() => undefined);
  ready.set(id, going);
  return going;
}
