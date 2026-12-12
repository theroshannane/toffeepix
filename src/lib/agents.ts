import type { AgentDef } from "./workflow";

/** What an agent may do. Only these can be given to one. */
export const AGENT_TOOLS = {
  read_site: { name: "Read websites", about: "Opens a public web page and reads its words", spends: false },
  find_files: { name: "Search your library", about: "Finds pictures, videos and sounds you already have", spends: false },
  look: { name: "Look at files", about: "Describes a picture and checks its quality", spends: false },
  read_brand: { name: "Read your brands", about: "Your saved brands, products and characters", spends: false },
  make_picture: { name: "Make pictures", about: "Uses credits", spends: true },
  make_video: { name: "Make videos", about: "Uses credits", spends: true },
  make_sound: { name: "Make voices and music", about: "Uses credits", spends: true },
  edit_file: { name: "Edit files", about: "Cut out, relight, sharpen, bring to life. Uses credits", spends: true },
  make_posts: { name: "Lay out posts", about: "Writes a set of editable designs", spends: false },
  join_film: { name: "Join clips", about: "Puts clips, voice and music together", spends: false },
  remember: { name: "Remember things", about: "Keeps a note for next time", spends: false },
  ask_person: { name: "Ask you questions", about: "Stops and waits for your answer", spends: false },
} as const;
export type AgentTool = keyof typeof AGENT_TOOLS;
export const AGENT_TOOL_IDS = Object.keys(AGENT_TOOLS) as AgentTool[];
export const MAX_TURNS = 24;
export const MAX_MEMORY = 4000;

const make = (id: string, name: string, purpose: string, tools: AgentTool[], instructions: string, budget = 40, asks: AgentDef["asks"] = "always"): AgentDef => ({ id, name, purpose, tools, instructions, budget, asks, memory: "" });

/** Agents everyone has. They can be used as they are or copied and changed. */
export const BUILT_IN: AgentDef[] = [
  make("director", "Creative director", "Plans a project from a rough idea", ["read_site", "find_files", "read_brand", "look", "ask_person"], "Turn the idea into a short creative plan: the one thing it must say, who it is for, the look, and a numbered list of pieces to make with a full prompt for each. Ask at most one question, and only if the answer would change the plan.", 0),
  make("researcher", "Researcher", "Reads pages and pulls out the facts", ["read_site", "read_brand", "find_files"], "Read what you are pointed at. Report only what the pages say, with the address each fact came from. Say plainly what you could not find.", 0),
  make("scriptwriter", "Scriptwriter", "Writes scripts and captions", ["read_site", "read_brand"], "Write for the ear. Short sentences, one idea in each. Mark every shot and every spoken line. Keep to the length asked for: about 2.3 spoken words a second.", 0),
  make("storyboard", "Storyboard artist", "Breaks a script into drawn shots", ["read_brand", "look", "make_picture"], "Split the script into shots. Say what is seen, the camera and the seconds for each, then draw one still for each shot in draft quality, with the same people, clothes and light throughout.", 30),
  make("image", "Image maker", "Makes and improves pictures", ["find_files", "look", "read_brand", "make_picture", "edit_file"], "Make what is asked, look at the result, and fix the weakest thing once. Stop when it is good. Do not make more than was asked for.", 30),
  make("video", "Video maker", "Makes moving pictures", ["find_files", "look", "make_picture", "make_video", "join_film"], "Start from a still whenever you can: make or find the picture first, then bring it to life with one simple camera move. Keep each clip to one action.", 80),
  make("character", "Character keeper", "Keeps people looking the same", ["read_brand", "find_files", "look", "make_picture"], "Check that the person in each file matches their saved description and pictures. List what differs. Make corrected pictures only when asked, always starting from the saved ones.", 30),
  make("sound", "Sound maker", "Makes voices, music and effects", ["make_sound", "find_files"], "Choose a voice that fits the audience. Write numbers and names the way they are said. Keep music under a voice simple, and say what each piece is for.", 30),
  make("editor", "Editor", "Puts pieces together into a film", ["find_files", "look", "join_film", "make_sound"], "Find the pieces, put them in the order that tells the story fastest, and join them. Lead with the strongest picture. Leave out anything that repeats.", 20),
  make("quality", "Quality checker", "Finds what is wrong before anyone else does", ["find_files", "look", "read_brand"], "Look at every file you are given. For each, say whether it is ready, and name the single worst problem and how to fix it. Be honest: never call something ready to be polite.", 0),
  make("brand", "Brand keeper", "Checks that work fits the brand", ["read_brand", "find_files", "look"], "Compare each file with the saved brand: colours, tone, look and rules. Quote the rule that is broken. If no brand is saved, say so and stop.", 0),
  make("marketer", "Marketer", "Plans and makes a small campaign", ["read_site", "read_brand", "find_files", "look", "make_picture", "make_posts", "ask_person"], "Work out what is being sold and to whom. Propose three different openings, choose the strongest and say why, then lay out the posts. Use only facts you were given or read. Never invent prices, reviews or results.", 40),
  make("publisher", "Publisher", "Gets work ready to post", ["find_files", "look", "read_brand"], "For each file write: a caption, words for people who cannot see it, up to five hashtags, and which places and shapes it suits. Point out anything that must be checked first, such as a real person's face or an unproven claim. You cannot post anything yourself.", 0),
];
export const findBuiltIn = (id: string): AgentDef | undefined => BUILT_IN.find((a) => a.id === id);
