import type { Aspect } from "./models";

export interface Scene { id: string; name: string; note: string; prompt: string; aspect: Aspect }

/** Places to photograph a product. Each keeps the product itself exactly as it is. */
export const SCENES: Scene[] = [
  { id: "plain", name: "Plain white", note: "For a shop page", aspect: "1:1", prompt: "A catalogue photograph of the product on pure white, centred, soft even light, a faint contact shadow." },
  { id: "detail", name: "Close detail", note: "Texture and finish", aspect: "1:1", prompt: "A macro photograph of one detail of the product, showing its real texture and finish, shallow focus." },
  { id: "above", name: "From above", note: "Flat lay", aspect: "4:5", prompt: "A flat lay photograph from directly above, the product on a textured surface with two or three plain props that suit it." },
  { id: "hand", name: "In the hand", note: "Shows the size", aspect: "4:5", prompt: "The product held naturally in one hand, true to its real size, soft window light, plain background." },
  { id: "home", name: "At home", note: "Everyday use", aspect: "4:5", prompt: "The product in everyday use in a lived-in home, morning light, natural and unposed." },
  { id: "outdoors", name: "Outdoors", note: "Fresh air", aspect: "16:9", prompt: "The product outdoors in a natural place that suits it, late afternoon sun, wide view." },
  { id: "studio", name: "Studio drama", note: "For a launch", aspect: "16:9", prompt: "A dramatic studio photograph of the product, one hard light from the side, deep coloured backdrop, bold shadow." },
  { id: "gift", name: "Festive", note: "Season and gifts", aspect: "4:5", prompt: "The product as a gift, warm small lights out of focus behind, ribbon and paper nearby, festive and tasteful." },
  { id: "shelf", name: "On a shelf", note: "In a shop", aspect: "16:9", prompt: "The product on a well-lit shelf in a good shop, other goods plain and out of focus." },
  { id: "space", name: "Room for words", note: "For an advert", aspect: "16:9", prompt: "The product to the right, large empty space on the left in one soft colour, clean advert photograph." },
];

export const findScene = (id: string): Scene | undefined => SCENES.find((s) => s.id === id);
