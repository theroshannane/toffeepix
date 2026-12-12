/** A place built in 3D. Distances are in metres. Y is up, and the floor is at 0. */

export type Vec3 = [number, number, number];

/** Ready-made things, with their natural width, height and depth. */
export const SHAPES = {
  box: { name: "Box", size: [1, 1, 1] }, sphere: { name: "Ball", size: [1, 1, 1] }, cylinder: { name: "Cylinder", size: [1, 1, 1] }, cone: { name: "Cone", size: [1, 1, 1] },
  wall: { name: "Wall", size: [4, 2.7, 0.2] }, arch: { name: "Arch", size: [3, 3.2, 0.6] }, stairs: { name: "Stairs", size: [2, 1.6, 2.4] }, platform: { name: "Platform", size: [4, 0.3, 4] },
  house: { name: "House", size: [6, 5, 6] }, tower: { name: "Tower block", size: [10, 30, 10] }, door: { name: "Door", size: [1, 2.1, 0.12] }, window: { name: "Window", size: [1.6, 1.4, 0.12] },
  table: { name: "Table", size: [1.6, 0.75, 0.9] }, chair: { name: "Chair", size: [0.5, 0.95, 0.5] }, sofa: { name: "Sofa", size: [2.1, 0.85, 0.95] }, bed: { name: "Bed", size: [1.7, 0.95, 2.1] }, shelf: { name: "Shelf", size: [1.2, 2, 0.35] }, plant: { name: "Pot plant", size: [0.6, 1.2, 0.6] },
  tree: { name: "Tree", size: [4, 6, 4] }, pine: { name: "Pine", size: [3, 8, 3] }, bush: { name: "Bush", size: [1.2, 0.9, 1.2] }, rock: { name: "Rock", size: [1.4, 1, 1.2] },
  person: { name: "Person", size: [0.5, 1.75, 0.35] }, car: { name: "Car", size: [1.8, 1.45, 4.3] }, bench: { name: "Bench", size: [1.6, 0.85, 0.6] }, lamp: { name: "Street lamp", size: [0.6, 4.5, 0.6] },
} as const satisfies Record<string, { name: string; size: Vec3 }>;

export type Shape = keyof typeof SHAPES;
export const SHAPE_IDS = Object.keys(SHAPES) as Shape[];

export const SHELVES: { name: string; shapes: Shape[] }[] = [
  { name: "Building", shapes: ["wall", "door", "window", "arch", "stairs", "platform", "house", "tower"] },
  { name: "Indoors", shapes: ["table", "chair", "sofa", "bed", "shelf", "plant"] },
  { name: "Outdoors", shapes: ["tree", "pine", "bush", "rock", "bench", "lamp"] },
  { name: "Life", shapes: ["person", "car"] },
  { name: "Basics", shapes: ["box", "sphere", "cylinder", "cone"] },
];

export interface Thing {
  id: string;
  name: string;
  /** "object" is a 3D object from the library. */
  shape: Shape | "object";
  assetId?: string;
  at: Vec3;
  /** Degrees, turning about the vertical. */
  turn: number;
  /** How many times its natural size. */
  size: Vec3;
  color: string;
}

export interface View { id: string; name: string; from: Vec3; to: Vec3 }

export const GROUNDS = { grass: "Grass", sand: "Sand", stone: "Stone", concrete: "Concrete", wood: "Wood", floor: "Pale floor", snow: "Snow", water: "Water" } as const;
export type Ground = keyof typeof GROUNDS;
export const WEATHERS = { clear: "Clear", cloudy: "Cloudy", fog: "Fog", rain: "Rain", snow: "Snow" } as const;
export type Weather = keyof typeof WEATHERS;

export interface World {
  /** What this place is, in words. Used when it is turned into a picture or film. */
  about: string;
  ground: Ground;
  hour: number;
  weather: Weather;
  things: Thing[];
  views: View[];
}

export const MAX_THINGS = 200;
export const MAX_VIEWS = 12;
export const FIRST_VIEW: Omit<View, "id" | "name"> = { from: [9, 5, 12], to: [0, 1, 0] };
export const BLANK_WORLD: World = { about: "", ground: "grass", hour: 9, weather: "clear", things: [], views: [] };

export const COLORS: Partial<Record<Shape, string>> = { wall: "#e7e3da", house: "#d8c7ad", tower: "#b9c2cc", tree: "#5e8a4a", pine: "#41694a", bush: "#6b944f", rock: "#8b8d90", person: "#3b82f6", car: "#b3261e", sofa: "#6b7f8f", bed: "#dfe5ec", table: "#9a7350", chair: "#9a7350", shelf: "#8a6a4d", bench: "#86674a", lamp: "#3a3f45", door: "#7c5a3c", window: "#9ec5e8", plant: "#4f8a55", platform: "#c9c9c4", arch: "#d9d2c3", stairs: "#c9c4ba" };
export const colorOf = (shape: Shape): string => COLORS[shape] ?? "#8fa3c4";

const HOURS: [number, string][] = [[5, "before dawn"], [7, "sunrise"], [10, "morning"], [14, "the middle of the day"], [17, "afternoon"], [19.5, "sunset"], [21, "dusk"], [24, "night"]];
export const hourName = (hour: number): string => (hour < 4 ? "night" : HOURS.find(([until]) => hour <= until)![1]);

const WEATHER_WORDS: Record<Weather, string> = { clear: "clear sky", cloudy: "overcast sky", fog: "thick fog", rain: "steady rain, wet surfaces", snow: "falling snow" };

/** The instruction that turns a plain 3D view into a real-looking picture. */
export function asPhotograph(world: World, extra: string): string {
  const names = [...new Set(world.things.map((t) => t.name))].slice(0, 24).join(", ");
  return `Turn this plain 3D layout into a real photograph. Keep the camera, the layout and every object in the same place and at the same size. ${world.about ? `The place: ${world.about.trim().replace(/[.!?]?$/, ".")} ` : ""}${names ? `In it: ${names}. ` : ""}It is ${hourName(world.hour)}, ${WEATHER_WORDS[world.weather]}. Real materials, real light and shadows, natural detail. No 3D render look.${extra ? ` ${extra}` : ""}`;
}
