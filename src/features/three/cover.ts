import { Color, DirectionalLight } from "three";
import { api, fileUrl, type Asset } from "@/client/api";
import { loadObject, openStage, snapshot, type Stage } from "./stage";

const SIDE = 640;
export const COVER_VIEW: [number, number, number] = [1.9, 1.5, 2.5];
export const COVER_MIDDLE = 0.5;

/** Points the camera and the light at an object standing in the middle. */
export function pose(stage: Stage): void {
  stage.camera.position.set(...COVER_VIEW);
  stage.controls.target.set(0, COVER_MIDDLE, 0);
  stage.camera.lookAt(0, COVER_MIDDLE, 0);
  const key = new DirectionalLight(0xffffff, 1.6);
  key.position.set(2, 4, 3);
  stage.scene.add(key);
}

/** Photographs what is on the stage and keeps it as the object's picture. */
export async function saveCover(stage: Stage, asset: Asset): Promise<void> {
  const before = stage.scene.background;
  stage.scene.background = new Color("#eef2f7");
  const picture = await snapshot(stage, "image/jpeg");
  stage.scene.background = before;
  if (!picture) return;
  const form = new FormData();
  form.set("file", new File([picture], "cover.jpg"));
  await api(`/assets/${asset.id}/cover`, { form });
}

/** Draws an object out of sight, to get a picture of it. */
export async function makeCover(asset: Asset): Promise<void> {
  const holder = document.createElement("div");
  holder.style.cssText = `position:fixed;left:-9999px;top:0;width:${SIDE}px;height:${SIDE}px`;
  document.body.append(holder);
  let stage: Stage | null = null;
  try {
    stage = openStage(holder);
    pose(stage);
    stage.scene.add(await loadObject(fileUrl(asset.id), 1));
    await saveCover(stage, asset);
  } finally {
    stage?.end();
    holder.remove();
  }
}
