import { zip } from "fflate";
import type { Job } from "@/client/api";
import { FORMATS, type Page, type Style } from "@/lib/design";
import { drawPage } from "./draw";
import { fontsReady } from "./fonts";
import { finder, loadPicture, pictureIds } from "./pictures";

export interface Sheet { pages: readonly Page[]; style: Style; jobs: readonly Job[]; title: string }

export const safeName = (text: string): string => text.replace(/[^\p{L}\p{N} _-]+/gu, "").trim().slice(0, 60) || "design";

/** A page at full size. */
export async function pageBlob(page: Page, style: Style, jobs: readonly Job[], type: "image/png" | "image/jpeg"): Promise<Blob> {
  const [w, h] = FORMATS[page.format].size;
  await fontsReady(style.fonts);
  await Promise.all(pictureIds(page, style, jobs).map((id) => loadPicture(id)));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  drawPage(canvas.getContext("2d")!, page, style, finder(page, style, jobs), false);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.92));
  if (!blob) throw new Error("The page could not be drawn.");
  return blob;
}

export function saveFile(blob: Blob, name: string): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

const bytesOf = async (blob: Blob): Promise<Uint8Array<ArrayBuffer>> => new Uint8Array(await blob.arrayBuffer());

/** Every page as PNG, in one zip. */
export async function pagesZip({ pages, style, jobs }: Sheet): Promise<Blob> {
  const files: Record<string, Uint8Array> = {};
  for (const [i, page] of pages.entries()) files[`${String(i + 1).padStart(2, "0")} ${safeName(page.name)}.png`] = await bytesOf(await pageBlob(page, style, jobs, "image/png"));
  return new Promise((resolve, reject) => zip(files, { level: 0 }, (error, data) => (error ? reject(error) : resolve(new Blob([data as Uint8Array<ArrayBuffer>], { type: "application/zip" })))));
}

/** Page pixels to PDF points: a poster comes out at A4. */
const POINTS = 842 / 2246;

/** Every page as one PDF, each a full-page picture. */
export async function pagesPdf({ pages, style, jobs, title }: Sheet): Promise<Blob> {
  const text = new TextEncoder();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const at: number[] = [];
  let length = 0;
  const put = (data: string | Uint8Array<ArrayBuffer>) => { const bytes = typeof data === "string" ? text.encode(data) : data; parts.push(bytes); length += bytes.length; };
  const object = (id: number, body: () => void) => { at[id] = length; put(`${id} 0 obj\n`); body(); put("\nendobj\n"); };

  put("%PDF-1.4\n%âã\n");
  const first = 4;
  object(1, () => put("<< /Type /Catalog /Pages 2 0 R >>"));
  object(2, () => put(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${first + i * 3} 0 R`).join(" ")}] >>`));
  object(3, () => put(`<< /Title (${safeName(title).replace(/[^\x20-\x7e]/g, "")}) /Producer (ToffeePix) >>`));
  for (const [i, page] of pages.entries()) {
    const [w, h] = FORMATS[page.format].size;
    const [pw, ph] = [w, h].map((n) => (n * POINTS).toFixed(2));
    const image = await bytesOf(await pageBlob(page, style, jobs, "image/jpeg"));
    const id = first + i * 3;
    const draw = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
    object(id, () => put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>`));
    object(id + 1, () => { put(`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>\nstream\n`); put(image); put("\nendstream"); });
    object(id + 2, () => put(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`));
  }
  const table = length;
  put(`xref\n0 ${at.length}\n0000000000 65535 f \n${at.slice(1).map((n) => `${String(n).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${at.length} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${table}\n%%EOF`);
  return new Blob(parts, { type: "application/pdf" });
}
