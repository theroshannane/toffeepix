import { BoxGeometry, CanvasTexture, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, IcosahedronGeometry, Mesh, MeshStandardMaterial, PlaneGeometry, PointLight, RepeatWrapping, Shape as Outline, SphereGeometry, SRGBColorSpace, type BufferGeometry, type Material } from "three";
import { SHAPES, type Ground, type Shape, type Vec3 } from "@/lib/world";

const paint = (color: string, rough = 0.85, metal = 0): MeshStandardMaterial => new MeshStandardMaterial({ color, roughness: rough, metalness: metal });
const shade = (color: string, by: number): string => `#${new Color(color).offsetHSL(0, 0, by).getHexString()}`;

function part(geometry: BufferGeometry, material: Material, at: Vec3 = [0, 0, 0], turn: Vec3 = [0, 0, 0]): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(...at);
  mesh.rotation.set(...turn);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
const block = (w: number, h: number, d: number, material: Material, at: Vec3 = [0, 0, 0]): Mesh => part(new BoxGeometry(w, h, d), material, [at[0], at[1] + h / 2, at[2]]);
const rod = (r: number, h: number, material: Material, at: Vec3 = [0, 0, 0], top = r): Mesh => part(new CylinderGeometry(top, r, h, 20), material, [at[0], at[1] + h / 2, at[2]]);
const legs = (w: number, h: number, d: number, thick: number, material: Material): Mesh[] => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => block(thick, h, thick, material, [x! * (w / 2 - thick / 2), 0, z! * (d / 2 - thick / 2)]));

function leaves(radius: number, color: string, at: Vec3, seed: number): Mesh {
  const geometry = new IcosahedronGeometry(radius, 2);
  const p = geometry.attributes.position!;
  for (let i = 0; i < p.count; i++) { const k = 1 + Math.sin(p.getX(i) * 7 + seed) * Math.cos(p.getY(i) * 6 - seed) * 0.12; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  geometry.computeVertexNormals();
  return part(geometry, paint(color, 1), at);
}

/** Lit windows on a tower block. */
function facade(color: string): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64; canvas.height = 128;
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = color; pen.fillRect(0, 0, 64, 128);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { pen.fillStyle = (x * 7 + y * 13) % 5 === 0 ? "#f4d998" : shade(color, -0.28); pen.fillRect(x * 16 + 3, y * 16 + 4, 10, 9); }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(2, 3);
  return texture;
}

const BUILD: Record<Shape, (color: string) => (Mesh | Group | PointLight)[]> = {
  box: (c) => [block(1, 1, 1, paint(c))],
  sphere: (c) => [part(new SphereGeometry(0.5, 40, 28), paint(c, 0.5), [0, 0.5, 0])],
  cylinder: (c) => [rod(0.5, 1, paint(c))],
  cone: (c) => [part(new ConeGeometry(0.5, 1, 36), paint(c), [0, 0.5, 0])],
  wall: (c) => [block(4, 2.7, 0.2, paint(c, 0.95))],
  platform: (c) => [block(4, 0.3, 4, paint(c))],
  stairs: (c) => Array.from({ length: 8 }, (_, i) => block(2, 0.2 * (i + 1), 0.3, paint(c), [0, 0, 1.05 - i * 0.3])),
  arch: (c) => {
    const face = new Outline();
    face.moveTo(-1.5, 0).lineTo(-1.5, 3.2).lineTo(1.5, 3.2).lineTo(1.5, 0).lineTo(1, 0).lineTo(1, 1.6).absarc(0, 1.6, 1, 0, Math.PI, false).lineTo(-1, 0).closePath();
    return [part(new ExtrudeGeometry(face, { depth: 0.6, bevelEnabled: false }), paint(c, 0.95), [0, 0, -0.3])];
  },
  house: (c) => {
    const gable = new Outline();
    gable.moveTo(-3.3, 0).lineTo(0, 2.2).lineTo(3.3, 0).closePath();
    const glass = paint("#8db4d0", 0.15);
    return [block(6, 2.9, 5.6, paint(c, 0.95)), part(new ExtrudeGeometry(gable, { depth: 6, bevelEnabled: false }), paint("#8d4f3c", 0.9), [0, 2.85, -3]), block(1, 2.1, 0.1, paint("#5d4330"), [0, 0, 2.8]), ...[-2, 2].map((x) => block(1.2, 1.1, 0.08, glass, [x, 1.1, 2.8]))];
  },
  tower: (c) => [block(10, 30, 10, new MeshStandardMaterial({ map: facade(c), roughness: 0.6, emissive: "#ffffff", emissiveMap: facade("#000000"), emissiveIntensity: 0.16 })), block(10.3, 0.5, 10.3, paint(shade(c, -0.1)), [0, 30, 0])],
  door: (c) => [block(0.9, 2.05, 0.06, paint(c, 0.6)), block(0.06, 2.1, 0.12, paint(shade(c, 0.12)), [-0.47, 0, 0]), block(0.06, 2.1, 0.12, paint(shade(c, 0.12)), [0.47, 0, 0]), part(new SphereGeometry(0.035), paint("#d8c27a", 0.3, 0.8), [0.35, 1, 0.06])],
  window: (c) => [part(new BoxGeometry(1.5, 1.3, 0.03), new MeshStandardMaterial({ color: c, roughness: 0.05, transparent: true, opacity: 0.55 }), [0, 0.7, 0]), ...[[1.6, 0.06, 0, 0], [1.6, 0.06, 0, 1.34], [0.06, 1.4, -0.77, 0], [0.06, 1.4, 0.77, 0], [0.04, 1.4, 0, 0]].map(([w, h, x, y]) => block(w!, h!, 0.1, paint("#f4f2ee"), [x!, y!, 0]))],
  table: (c) => [block(1.6, 0.05, 0.9, paint(c, 0.6), [0, 0.7, 0]), ...legs(1.5, 0.7, 0.8, 0.06, paint(shade(c, -0.08)))],
  chair: (c) => [block(0.46, 0.05, 0.46, paint(c, 0.6), [0, 0.43, 0]), block(0.46, 0.5, 0.05, paint(c, 0.6), [0, 0.46, -0.21]), ...legs(0.46, 0.43, 0.46, 0.045, paint(shade(c, -0.08)))],
  sofa: (c) => [block(2.1, 0.42, 0.9, paint(c, 1), [0, 0.06, 0]), block(2.1, 0.5, 0.22, paint(c, 1), [0, 0.35, -0.36]), ...[-0.95, 0.95].map((x) => block(0.2, 0.58, 0.9, paint(shade(c, -0.04), 1), [x, 0.06, 0])), ...[-0.43, 0.43].map((x) => block(0.8, 0.14, 0.64, paint(shade(c, 0.05), 1), [x, 0.46, 0.08]))],
  bed: (c) => [block(1.7, 0.3, 2.1, paint("#8a6a4d")), block(1.62, 0.24, 2, paint(c, 1), [0, 0.3, 0.02]), block(1.7, 0.95, 0.08, paint("#8a6a4d"), [0, 0, -1.02]), ...[-0.42, 0.42].map((x) => block(0.6, 0.13, 0.38, paint("#ffffff", 1), [x, 0.53, -0.72]))],
  shelf: (c) => [...[0, 0.48, 0.96, 1.44, 1.94].map((y) => block(1.2, 0.04, 0.35, paint(c, 0.7), [0, y, 0])), ...[-0.58, 0.58].map((x) => block(0.04, 2, 0.35, paint(c, 0.7), [x, 0, 0])), ...["#b3543f", "#3f6fb3", "#d0a94a", "#5b8a5e", "#6a5f8c", "#c9c4ba"].map((book, i) => block(0.08 + (i % 2) * 0.03, 0.3, 0.22, paint(book), [-0.45 + i * 0.15, 0.52 + (i % 3) * 0.48, 0]))],
  plant: (c) => [rod(0.17, 0.36, paint("#b5694a"), [0, 0, 0], 0.23), leaves(0.34, c, [0, 0.72, 0], 1), leaves(0.22, shade(c, 0.05), [0.1, 1, 0.05], 4)],
  tree: (c) => [rod(0.28, 2.6, paint("#6d5440", 1), [0, 0, 0], 0.18), leaves(1.5, c, [0, 3.7, 0], 1), leaves(1.1, shade(c, 0.04), [1, 3.1, 0.4], 3), leaves(1.1, shade(c, -0.04), [-0.9, 3.2, -0.4], 5), leaves(1, shade(c, 0.02), [0.1, 4.9, -0.2], 7)],
  pine: (c) => [rod(0.2, 1.4, paint("#5f4a3a", 1)), ...[[1.5, 2.8, 1], [1.2, 2.5, 2.9], [0.85, 2.2, 4.6], [0.5, 1.8, 6.2]].map(([r, h, y]) => part(new ConeGeometry(r!, h!, 18), paint(c, 1), [0, y! + h! / 2, 0]))],
  bush: (c) => [leaves(0.48, c, [0, 0.42, 0], 2), leaves(0.36, shade(c, 0.04), [0.35, 0.32, 0.1], 5), leaves(0.36, shade(c, -0.03), [-0.34, 0.32, -0.08], 8)],
  rock: (c) => { const m = leaves(0.6, c, [0, 0.42, 0], 11); m.scale.set(1.15, 0.8, 1); (m.material as MeshStandardMaterial).flatShading = true; return [m]; },
  person: (c) => [part(new CapsuleGeometry(0.2, 0.45, 8, 16), paint(c), [0, 1.16, 0]), part(new SphereGeometry(0.13, 24, 18), paint("#c69478", 0.7), [0, 1.61, 0]), ...[-0.1, 0.1].map((x) => part(new CapsuleGeometry(0.08, 0.68, 6, 12), paint("#384252"), [x, 0.42, 0])), ...[-0.27, 0.27].map((x) => part(new CapsuleGeometry(0.055, 0.5, 6, 12), paint(shade(c, -0.05)), [x, 1.14, 0], [0, 0, x > 0 ? 0.12 : -0.12]))],
  car: (c) => [block(1.8, 0.6, 4.3, paint(c, 0.3, 0.35), [0, 0.35, 0]), block(1.6, 0.55, 2.2, paint("#1f2a36", 0.15, 0.2), [0, 0.92, -0.2]), ...[[-0.82, 1.35], [0.82, 1.35], [-0.82, -1.35], [0.82, -1.35]].map(([x, z]) => part(new CylinderGeometry(0.35, 0.35, 0.24, 24), paint("#17191c"), [x!, 0.35, z!], [0, 0, Math.PI / 2])), ...[-0.6, 0.6].map((x) => block(0.36, 0.16, 0.06, new MeshStandardMaterial({ color: "#fff6d8", emissive: "#fff2c4", emissiveIntensity: 0.6 }), [x, 0.6, 2.13]))],
  bench: (c) => [block(1.6, 0.06, 0.5, paint(c), [0, 0.42, 0]), block(1.6, 0.4, 0.05, paint(c), [0, 0.48, -0.26]), ...[-0.65, 0.65].map((x) => block(0.07, 0.44, 0.5, paint("#3a3f45", 0.5, 0.6), [x, 0, 0]))],
  lamp: (c) => {
    const light = new PointLight("#ffd9a0", 18, 18, 1.8);
    light.position.set(0, 4.1, 0);
    return [rod(0.07, 4.1, paint(c, 0.5, 0.6)), rod(0.16, 0.2, paint(c, 0.5, 0.6)), part(new SphereGeometry(0.22, 24, 16), new MeshStandardMaterial({ color: "#fff3d9", emissive: "#ffd9a0", emissiveIntensity: 1.6 }), [0, 4.25, 0]), light];
  },
};

/** A ready-made thing, standing on the floor. */
export function buildShape(shape: Shape, color: string): Group {
  const group = new Group();
  group.add(...BUILD[shape](color));
  return group;
}

/** The natural size of a thing, for drawing plans. */
export const footprint = (shape: Shape | "object"): [number, number] => (shape === "object" ? [1, 1] : [SHAPES[shape].size[0], SHAPES[shape].size[2]]);

export const GROUND_COLOR: Record<Ground, string> = { grass: "#7d9a58", sand: "#dcc79d", stone: "#a09e98", concrete: "#b9bcc0", wood: "#a87d55", floor: "#e9e7e2", snow: "#f1f4f8", water: "#2f6f94" };
const EXTENT = 700;

function speckled(color: string, ground: Ground): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = color; pen.fillRect(0, 0, 256, 256);
  const spread = ground === "floor" || ground === "snow" ? 0.015 : 0.045;
  for (let i = 0; i < 2600; i++) { pen.fillStyle = shade(color, (Math.random() - 0.5) * spread * 2); pen.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1 + Math.random() * 3); }
  if (ground === "wood") for (let y = 0; y < 256; y += 32) { pen.fillStyle = shade(color, -0.1); pen.fillRect(0, y, 256, 1.5); pen.fillRect((y * 5) % 256, y, 1.5, 32); }
  if (ground === "stone") for (let y = 0; y < 256; y += 64) for (let x = 0; x < 256; x += 64) { pen.strokeStyle = shade(color, -0.12); pen.lineWidth = 2; pen.strokeRect(x + ((y / 64) % 2) * 32, y, 64, 64); }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  const size = ground === "wood" ? 2 : 4;
  texture.repeat.set(EXTENT / size, EXTENT / size);
  texture.anisotropy = 8;
  return texture;
}

export function buildGround(ground: Ground): Mesh {
  const wet = ground === "water";
  const mesh = new Mesh(new PlaneGeometry(EXTENT, EXTENT), new MeshStandardMaterial({ map: speckled(GROUND_COLOR[ground], ground), roughness: wet ? 0.12 : ground === "floor" || ground === "wood" ? 0.55 : 1, metalness: wet ? 0.25 : 0, side: DoubleSide }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  return mesh;
}
