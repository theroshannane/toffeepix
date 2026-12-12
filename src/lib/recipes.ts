import type { Step } from "./workflow";

/** Workflows to start from. */
export interface Recipe { id: string; name: string; about: string; steps: Step[] }

export const RECIPES: Recipe[] = [
  {
    id: "site-to-advert", name: "Website to advert", about: "Reads a page, then makes a picture, a clip, a voice and a finished film",
    steps: [
      { id: "website", name: "Website", kind: "text-in", set: { example: "yourshop.com/new-candle" } },
      { id: "page", name: "Read the page", kind: "site", set: { address: "{{website}}" } },
      { id: "brief", name: "Write the brief", kind: "write", set: { ask: "From this page, write a short advert brief in four lines: what is sold, who wants it, the strongest true reason to buy, and the look of the pictures. Use only facts on the page.\n\n{{page}}" } },
      { id: "scene", name: "Plan the picture", kind: "write", set: { ask: "Write one instruction for a photograph that sells this, in two sentences: subject, place, light and framing. No words in the picture.\n\n{{brief}}" } },
      { id: "line", name: "Write the line", kind: "write", set: { ask: "Write one spoken line for a 5 second advert, at most 12 words. Only the line itself.\n\n{{brief}}" } },
      { id: "picture", name: "Make the picture", kind: "picture", set: { prompt: "{{scene}}", aspect: "9:16", quality: "standard" } },
      { id: "voice", name: "Record the line", kind: "sound", set: { use: "voice", text: "{{line}}", voice: "Sulafat", seconds: 20 } },
      { id: "good", name: "Check the picture", kind: "check", set: { file: "picture", least: 3 } },
      { id: "ok", name: "Ask me first", kind: "approve", set: { note: "Happy with the picture and the line? The video is next.", files: ["picture", "voice"] } },
      { id: "clip", name: "Make the clip", kind: "video", set: { prompt: "Slow, steady push in. Gentle natural movement.", picture: "picture", aspect: "9:16", seconds: "5", quality: "standard" } },
      { id: "film", name: "Join into a film", kind: "join", set: { clips: ["clip"], voice: "voice", aspect: "9:16" } },
      { id: "keep", name: "Save the result", kind: "save", set: { files: ["film", "picture"] } },
    ],
  },
  {
    id: "product-set", name: "Product photo set", about: "One photo of a product becomes three scenes and a clean cut-out",
    steps: [
      { id: "photo", name: "Photo of the product", kind: "file-in", set: { kind: "image" } },
      { id: "cut-out", name: "Cut it out", kind: "edit", set: { file: "photo", tool: "cutout", quality: "standard" } },
      { id: "at-home", name: "At home", kind: "picture", set: { prompt: "The product in this picture on a kitchen shelf in soft morning light. Keep its shape, colours and every word on it exactly as shown.", pictures: ["photo"], aspect: "4:5", quality: "standard" } },
      { id: "outside", name: "Outside", kind: "picture", set: { prompt: "The product in this picture on a stone wall in a garden, late afternoon sun. Keep its shape, colours and every word on it exactly as shown.", pictures: ["photo"], aspect: "4:5", quality: "standard" } },
      { id: "in-use", name: "In someone's hands", kind: "picture", set: { prompt: "The product in this picture held in two hands, plain background, soft window light. Keep its shape, colours and every word on it exactly as shown.", pictures: ["photo"], aspect: "1:1", quality: "standard" } },
      { id: "keep", name: "Save the set", kind: "save", set: { files: ["cut-out", "at-home", "outside", "in-use"] } },
    ],
  },
  {
    id: "weekly-post", name: "A post every week", about: "Thinks of an idea, makes it, and waits for your yes. Put it on a schedule",
    steps: [
      { id: "about", name: "What you do", kind: "text-in", set: { example: "A bakery in Pune that makes sourdough", value: "" } },
      { id: "idea", name: "Think of a post", kind: "write", set: { ask: "Think of one useful post for this business. Give a caption of at most 40 words and nothing else. No hashtags.\n\n{{about}}" } },
      { id: "scene", name: "Plan the picture", kind: "write", set: { ask: "Write one instruction for a photograph to go with this caption: subject, place, light. No words in the picture.\n\n{{idea}}" } },
      { id: "picture", name: "Make the picture", kind: "picture", set: { prompt: "{{scene}}", aspect: "4:5", quality: "standard" } },
      { id: "ok", name: "Ask me first", kind: "approve", set: { note: "{{idea}}", files: ["picture"] } },
      { id: "keep", name: "Save the post", kind: "save", set: { files: ["picture"], approve: true } },
      { id: "ready", name: "Tell me", kind: "notify", set: { message: "This week's post is ready. Caption: {{idea}}" } },
    ],
  },
  {
    id: "talking-picture", name: "Talking picture", about: "A picture and a spoken line become a short film",
    steps: [
      { id: "line", name: "What it says", kind: "text-in", set: { example: "Good morning. The kettle is on." } },
      { id: "scene", name: "What you see", kind: "text-in", set: { example: "A quiet kitchen at dawn" } },
      { id: "better", name: "Improve the idea", kind: "improve", set: { prompt: "{{scene}}", for: "image" } },
      { id: "picture", name: "Make the picture", kind: "picture", set: { prompt: "{{better}}", aspect: "9:16", quality: "standard" } },
      { id: "voice", name: "Record the line", kind: "sound", set: { use: "voice", text: "{{line}}", voice: "Charon", seconds: 20 } },
      { id: "film", name: "Join into a film", kind: "join", set: { clips: ["picture"], voice: "voice", aspect: "9:16" } },
    ],
  },
  {
    id: "clean-up", name: "Clean up a picture", about: "Checks a picture, then makes it twice the size if it is small",
    steps: [
      { id: "photo", name: "Picture", kind: "file-in", set: { kind: "image" } },
      { id: "good", name: "Is it good enough?", kind: "check", set: { file: "photo", least: 4 } },
      { id: "bigger", name: "Sharpen it", kind: "edit", set: { file: "photo", tool: "upscale", quality: "standard" }, when: { step: "good", is: "no" } },
      { id: "done", name: "Tell me", kind: "notify", set: { message: "Done. {{good}}" } },
    ],
  },
];
