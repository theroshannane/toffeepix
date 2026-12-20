import type { Aspect, Kind } from "./models";

export type Extra = "mask" | "audio" | "video" | "image";

export interface Tool {
  id: string;
  name: string;
  about: string;
  source: "image" | "video";
  makes: Kind;
  /** Models made for this, best first. None means any picture model that takes a reference. */
  models: string[];
  words?: { label: string; placeholder: string; needed: boolean; ideas?: string[] };
  /** Turns the person's words into an instruction for the model. */
  ask?: (words: string) => string;
  /** The new shape is chosen. */
  shapes?: readonly Aspect[];
  /** Seconds to add. */
  seconds?: readonly number[];
  needs?: Extra;
  /** The longest clip it takes. */
  maxSeconds?: number;
  /** What the person must confirm first. */
  agree?: string;
  /** What to expect, said plainly. */
  limit: string;
}

const KEEP = "Keep everything else exactly as it is: the same people and faces, the same framing, the same words on signs and labels.";
const LIKENESS = "I have the right to use this person's face and voice.";

export const TOOLS: Tool[] = [
  {
    id: "change", name: "Change something", about: "Say what to change. The rest stays.", source: "image", makes: "image", models: [],
    words: { label: "What should change?", placeholder: "Make the jacket dark green", needed: true, ideas: ["Make it winter", "Add a person reading", "Swap the cup for a glass"] },
    ask: (w) => `Edit the first picture. ${w}\n${KEEP}`, limit: "Small details may shift. Check hands, faces and words.",
  },
  {
    id: "repaint", name: "Repaint a part", about: "Brush over one part. Only that part changes.", source: "image", makes: "image", models: ["repaint"], needs: "mask",
    words: { label: "What should be there instead?", placeholder: "A vase of white tulips", needed: true }, limit: "Brush a little past the edges for a clean join.",
  },
  {
    id: "erase", name: "Remove something", about: "Name a thing and it goes.", source: "image", makes: "image", models: ["object-erase"],
    words: { label: "What should go?", placeholder: "The power lines", needed: true }, limit: "Works best on things that stand apart from what is behind them.",
  },
  {
    id: "background", name: "New background", about: "Keep the subject. Change the place.", source: "image", makes: "image", models: [],
    words: { label: "Where should it be?", placeholder: "On a marble counter by a window", needed: true, ideas: ["Plain white, soft shadow", "A quiet beach at sunset", "A busy Mumbai street at night"] },
    ask: (w) => `Replace the background of this picture. New background: ${w}\nKeep the subject exactly as it is, in the same place and at the same size, with clean edges. Match the light and shadows so it looks like one photograph.`, limit: "Fine hair and glass are the hardest edges.",
  },
  {
    id: "light", name: "Change the light", about: "Morning, night, studio, neon.", source: "image", makes: "image", models: [],
    words: { label: "What light?", placeholder: "Low golden sun from the left", needed: true, ideas: ["Golden hour", "Soft studio light", "Night, one street lamp", "Overcast and even"] },
    ask: (w) => `Relight this picture: ${w}\nChange only the light, the shadows and the colour of the light. ${KEEP}`, limit: "Very dark pictures have less detail to light.",
  },
  {
    id: "restyle", name: "New style", about: "The same scene, made another way.", source: "image", makes: "image", models: [],
    words: { label: "What style?", placeholder: "Watercolour on rough paper", needed: true, ideas: ["Pencil sketch", "Claymation", "Flat poster print", "Oil painting"] },
    ask: (w) => `Remake this picture in a new style: ${w}\nKeep the same subject, pose and composition.`, limit: "Ask for a kind of art, not a living artist.",
  },
  {
    id: "angle", name: "Another angle", about: "Move the camera.", source: "image", makes: "image", models: [],
    words: { label: "Where is the camera?", placeholder: "From above, looking down", needed: true, ideas: ["From above", "Low, looking up", "Close up", "From behind", "Wide, from far away"] },
    ask: (w) => `Show the same subject in the same place from a new camera position: ${w}\nKeep the subject's identity, clothes, colours, materials and surroundings the same.`, limit: "The model has to guess what it cannot see.",
  },
  { id: "expand", name: "Make it wider or taller", about: "Adds more picture around the edges.", source: "image", makes: "image", models: ["expand"], shapes: ["1:1", "4:5", "9:16", "16:9", "4:3"], limit: "The middle stays untouched. The new edges are invented." },
  { id: "upscale", name: "Bigger and sharper", about: "Twice the size, for print.", source: "image", makes: "image", models: ["upscale"], limit: "It cannot bring back what was never there." },
  { id: "cutout", name: "Cut out", about: "Removes the background.", source: "image", makes: "image", models: ["background-remove"], limit: "Saved as a PNG with nothing behind it." },
  {
    id: "motion", name: "Copy a movement", about: "The person in your picture moves like the person in a video.", source: "image", makes: "video", models: ["motion-best"], needs: "video", maxSeconds: 30, agree: LIKENESS,
    words: { label: "Anything else?", placeholder: "She smiles at the end", needed: false }, limit: "One person, whole body in view, in both the picture and the video.",
  },
  {
    id: "clip-change", name: "Change something", about: "Say what to change. The movement stays.", source: "video", makes: "video", models: ["video-edit"], maxSeconds: 15,
    words: { label: "What should change?", placeholder: "Make it night, with rain", needed: true, ideas: ["Make it winter", "Turn it into a pencil drawing", "Change the car to red"] }, limit: "Clips up to 15 seconds. The sound may change too.",
  },
  {
    id: "clip-extend", name: "Make it longer", about: "Says what happens next.", source: "video", makes: "video", models: ["video-extend"], seconds: [5, 10], maxSeconds: 60,
    words: { label: "What happens next?", placeholder: "She turns and walks out of the frame", needed: true }, limit: "The further it goes, the more it may drift.",
  },
  {
    id: "clip-real", name: "Make a 3D move real", about: "Turns a plain 3D camera move into film.", source: "video", makes: "video", models: ["world-film"], maxSeconds: 15,
    words: { label: "What is this place?", placeholder: "A stone courtyard at sunset", needed: true }, limit: "Up to 15 seconds. Made for clips recorded in Worlds.",
  },
  { id: "clip-shape", name: "Change the shape", about: "Wide to tall, or tall to wide.", source: "video", makes: "video", models: ["video-reframe"], shapes: ["9:16", "16:9", "1:1", "4:3"], maxSeconds: 15, limit: "Clips up to 15 seconds. The new edges are invented." },
  { id: "clip-sharpen", name: "Sharper", about: "Brings a clip up to full HD.", source: "video", makes: "video", models: ["video-upscale"], maxSeconds: 60, limit: "It cannot bring back what was never there." },
  { id: "clip-captions", name: "Add captions", about: "Writes what is said onto the video.", source: "video", makes: "video", models: ["captions"], maxSeconds: 120, limit: "Clips up to 2 minutes. Clear speech works best; check names and numbers before you post." },
  { id: "clip-lips", name: "Match lips to a voice", about: "Moves the mouth to fit a recording.", source: "video", makes: "video", models: ["lip-sync"], needs: "audio", maxSeconds: 60, agree: LIKENESS, limit: "One face, towards the camera, works best." },
];

export const findTool = (id: string): Tool | undefined => TOOLS.find((t) => t.id === id);
