import { fileUrl, type Job } from "@/client/api";
import type { Page, PictureLayer, Style } from "@/lib/design";
import type { Find } from "./draw";

const cache = new Map<string, HTMLImageElement | Promise<HTMLImageElement>>();

export function loadPicture(id: string, width?: 640 | 1200): Promise<HTMLImageElement> {
  const key = `${id}:${width ?? "full"}`;
  const known = cache.get(key);
  if (known) return Promise.resolve(known);
  const going = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => { cache.set(key, img); resolve(img); };
    img.onerror = () => { cache.delete(key); reject(new Error("A picture could not be loaded.")); };
    img.src = fileUrl(id, width);
  });
  cache.set(key, going);
  return going;
}

/** The file a layer shows: the one chosen, the brand's logo, or the newest one made for this page. */
export function pictureId(page: Pick<Page, "id">, layer: PictureLayer, style: Style, jobs: readonly Job[]): string | null {
  if (layer.assetId) return layer.assetId;
  if (layer.role === "logo") return style.logoId;
  if (layer.role !== "picture") return null;
  return jobs.find((j) => j.pageId === page.id && j.asset?.kind === "image")?.asset?.id ?? null;
}

export const pictureIds = (page: Page, style: Style, jobs: readonly Job[]): string[] => [...new Set(page.layers.flatMap((l) => (l.kind === "picture" ? [pictureId(page, l, style, jobs)] : [])).filter((id): id is string => id !== null))];

export function finder(page: Page, style: Style, jobs: readonly Job[], width?: 640 | 1200): Find {
  return (layer) => {
    const id = pictureId(page, layer, style, jobs);
    if (!id) return null;
    const known = cache.get(`${id}:${width ?? "full"}`);
    return known instanceof HTMLImageElement ? known : "waiting";
  };
}
