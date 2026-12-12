import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { strToU8, Zip, ZipPassThrough } from "fflate";

export type ZipEntry = { name: string; text: string } | { name: string; path: string };

/** A zip sent piece by piece, so a big download never sits in memory. Pictures and video are already compressed, so nothing is squeezed again. */
export function zipStream(entries: readonly ZipEntry[]): ReadableStream<Uint8Array> {
  async function* pieces(): AsyncGenerator<Uint8Array> {
    const ready: Uint8Array[] = [];
    const zip = new Zip((error, piece) => {
      if (error) throw error;
      ready.push(piece);
    });
    for (const entry of entries) {
      const part = new ZipPassThrough(entry.name);
      zip.add(part);
      if ("text" in entry) part.push(strToU8(entry.text), true);
      else {
        for await (const chunk of createReadStream(entry.path)) {
          part.push(new Uint8Array(chunk as Buffer));
          yield* ready.splice(0);
        }
        part.push(new Uint8Array(0), true);
      }
      yield* ready.splice(0);
    }
    zip.end();
    yield* ready.splice(0);
  }
  return Readable.toWeb(Readable.from(pieces())) as ReadableStream<Uint8Array>;
}
