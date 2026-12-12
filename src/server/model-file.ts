import { randomInt } from "node:crypto";
import sharp from "sharp";
import { BadOutput, type Checked } from "./media";

const MAGIC = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;
const MAX_BYTES = 120 * 1024 * 1024;
const COVER_SIDE = 900;

interface Gltf {
  meshes?: { primitives?: { indices?: number; attributes?: Record<string, number> }[] }[];
  accessors?: { count?: number }[];
  buffers?: { uri?: string }[];
  images?: { uri?: string }[];
}

function readGltf(bytes: Buffer): Gltf {
  if (bytes.length < 28 || bytes.length > MAX_BYTES || bytes.readUInt32LE(0) !== MAGIC || bytes.readUInt32LE(4) !== 2) throw new BadOutput("The 3D object could not be read.");
  const length = bytes.readUInt32LE(12);
  if (bytes.readUInt32LE(16) !== JSON_CHUNK || 20 + length > bytes.length) throw new BadOutput("The 3D object could not be read.");
  try { return JSON.parse(bytes.toString("utf8", 20, 20 + length)) as Gltf; } catch { throw new BadOutput("The 3D object could not be read."); }
}

function countTriangles(gltf: Gltf): number {
  const corners = (gltf.meshes ?? []).flatMap((m) => m.primitives ?? []).map((p) => gltf.accessors?.[p.indices ?? p.attributes?.POSITION ?? -1]?.count ?? 0);
  return Math.round(corners.reduce((sum, n) => sum + n, 0) / 3);
}

/** A 3D object in one GLB file. It may not point at files somewhere else. */
export async function checkModel(bytes: Buffer, cover: Buffer | null = null): Promise<Checked & { triangles: number }> {
  const gltf = readGltf(bytes);
  if ([...(gltf.buffers ?? []), ...(gltf.images ?? [])].some((part) => part.uri !== undefined && !part.uri.startsWith("data:"))) throw new BadOutput("The 3D object came back incomplete.");
  const triangles = countTriangles(gltf);
  if (triangles === 0) throw new BadOutput("The 3D object came back empty.");
  const poster = cover ? await toCover(cover).catch(() => null) : null;
  return { mime: "model/gltf-binary", ext: "glb", width: null, height: null, durationMs: null, bytes, poster, triangles };
}

/** A picture of the object for the library. */
export const toCover = (picture: Buffer): Promise<Buffer> => sharp(picture, { limitInputPixels: 40_000_000 }).resize(COVER_SIDE, COVER_SIDE, { fit: "cover" }).flatten({ background: "#eef2f7" }).jpeg({ quality: 86 }).toBuffer();

/* ---------- A placeholder ---------- */

type Box = [x: number, y: number, z: number, w: number, h: number, d: number];
/** A plain chair, so nobody mistakes it for a real result. */
const CHAIR: Box[] = [[0, 0.5, 0, 1, 0.12, 1], [0, 1.05, -0.44, 1, 1, 0.12], [-0.42, 0.22, -0.42, 0.12, 0.45, 0.12], [0.42, 0.22, -0.42, 0.12, 0.45, 0.12], [-0.42, 0.22, 0.42, 0.12, 0.45, 0.12], [0.42, 0.22, 0.42, 0.12, 0.45, 0.12]];
const SIDES: { normal: number[]; corners: number[][] }[] = [[0, 1, 2], [1, 2, 0], [2, 0, 1]].flatMap(([axis, u, v]) => [1, -1].map((sign) => {
  const at = (a: number, b: number) => { const p = [0, 0, 0]; p[axis!] = sign; p[u!] = a * sign; p[v!] = b; return p; };
  const normal = [0, 0, 0];
  normal[axis!] = sign;
  return { normal, corners: [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)] };
}));

export function sampleModel(): Buffer {
  const spots: number[] = [];
  const normals: number[] = [];
  const order: number[] = [];
  for (const [x, y, z, w, h, d] of CHAIR) for (const side of SIDES) {
    const first = spots.length / 3;
    for (const c of side.corners) { spots.push(x + (c[0]! * w) / 2, y + (c[1]! * h) / 2, z + (c[2]! * d) / 2); normals.push(...side.normal); }
    order.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const data = Buffer.concat([Buffer.from(new Float32Array(spots).buffer), Buffer.from(new Float32Array(normals).buffer), Buffer.from(new Uint16Array(order).buffer)]);
  const size = spots.length * 4;
  const reach = (pick: (...n: number[]) => number) => [0, 1, 2].map((axis) => pick(...spots.filter((_, i) => i % 3 === axis)));
  const color = [[0.2, 0.39, 0.92, 1], [0.49, 0.23, 0.93, 1], [0.06, 0.6, 0.45, 1]][randomInt(3)];
  const json = Buffer.from(JSON.stringify({
    asset: { version: "2.0", generator: "ToffeePix sample" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: color, metallicFactor: 0.05, roughnessFactor: 0.6 } }],
    accessors: [{ bufferView: 0, componentType: 5126, count: spots.length / 3, type: "VEC3", min: reach(Math.min), max: reach(Math.max) }, { bufferView: 1, componentType: 5126, count: normals.length / 3, type: "VEC3" }, { bufferView: 2, componentType: 5123, count: order.length, type: "SCALAR" }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: size }, { buffer: 0, byteOffset: size, byteLength: size }, { buffer: 0, byteOffset: size * 2, byteLength: order.length * 2 }],
    buffers: [{ byteLength: data.length }],
  }));
  const pad = (b: Buffer, fill: number) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, fill)]);
  const chunk = (type: number, b: Buffer) => { const head = Buffer.alloc(8); head.writeUInt32LE(b.length, 0); head.writeUInt32LE(type, 4); return Buffer.concat([head, b]); };
  const body = Buffer.concat([chunk(JSON_CHUNK, pad(json, 0x20)), chunk(BIN_CHUNK, pad(data, 0))]);
  const head = Buffer.alloc(12);
  head.writeUInt32LE(MAGIC, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(body.length + 12, 8);
  return Buffer.concat([head, body]);
}
