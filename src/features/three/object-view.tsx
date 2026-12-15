"use client";

import { Grid3x3, RotateCcw, RotateCw, SunMedium } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type Mesh, type MeshStandardMaterial, type Object3D } from "three";
import { fileUrl, type Asset } from "@/client/api";
import { Spinner } from "@/components/ui";
import { pose, saveCover } from "./cover";
import { loadObject, openStage, type Stage } from "./stage";

const STEP = Math.PI / 6;

const eachMesh = (root: Object3D, fn: (m: MeshStandardMaterial) => void) => root.traverse((node) => { const { material } = node as Mesh; for (const m of Array.isArray(material) ? material : [material]) if (m) fn(m as MeshStandardMaterial); });

/** A 3D object to turn around. */
export default function ObjectView({ asset, onCover }: { asset: Asset; onCover?: () => void }) {
  const holder = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const object = useRef<Object3D | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "bad">("loading");
  const [lines, setLines] = useState(false);
  const [bright, setBright] = useState(false);

  useEffect(() => {
    if (!holder.current) return;
    let live = true;
    let opened: Stage;
    try { opened = openStage(holder.current); } catch { setState("bad"); return; }
    stage.current = opened;
    pose(opened);
    opened.controls.minDistance = 0.6;
    opened.controls.maxDistance = 8;
    void loadObject(fileUrl(asset.id), 1).then(async (loaded) => {
      if (!live) return;
      object.current = loaded;
      opened.scene.add(loaded);
      setState("ready");
      if (asset.hasPoster) return;
      await saveCover(opened, asset).then(onCover).catch(() => undefined);
    }).catch(() => { if (live) setState("bad"); });
    return () => { live = false; stage.current = null; opened.end(); };
    // The object on show only changes when the file does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asset.id]);

  useEffect(() => { if (object.current) eachMesh(object.current, (m) => { m.wireframe = lines; }); }, [lines, state]);
  useEffect(() => { if (stage.current) stage.current.renderer.toneMappingExposure = bright ? 1.7 : 1; }, [bright, state]);

  const turn = (by: number) => {
    const { camera, controls } = stage.current ?? {};
    if (!camera || !controls) return;
    const from = camera.position.clone().sub(controls.target);
    from.applyAxisAngle(camera.up, by);
    camera.position.copy(controls.target).add(from);
  };

  return (
    <div className="relative aspect-square w-full max-w-[70dvh]">
      <div ref={holder} className="absolute inset-0" role="img" aria-label={`${asset.title}, a 3D object. Drag to turn it.`} />
      {state === "loading" && <p className="absolute inset-0 grid place-items-center"><Spinner label="Opening the 3D object" /></p>}
      {state === "bad" && <p className="absolute inset-0 grid place-items-center px-8 text-center text-muted">This 3D object cannot be shown here. You can still download it.</p>}
      {state === "ready" && (
        <div className="glass absolute inset-x-0 bottom-2 mx-auto flex w-fit items-center gap-1 rounded-full border p-1">
          <button type="button" onClick={() => turn(-STEP)} aria-label="Turn left" className="btn btn-quiet btn-icon"><RotateCcw size={18} /></button>
          <button type="button" onClick={() => turn(STEP)} aria-label="Turn right" className="btn btn-quiet btn-icon"><RotateCw size={18} /></button>
          <button type="button" onClick={() => setBright((b) => !b)} aria-pressed={bright} aria-label="Brighter" className="btn btn-quiet btn-icon aria-pressed:bg-accent-wash aria-pressed:text-accent-deep"><SunMedium size={18} /></button>
          <button type="button" onClick={() => setLines((l) => !l)} aria-pressed={lines} aria-label="Show the lines" className="btn btn-quiet btn-icon aria-pressed:bg-accent-wash aria-pressed:text-accent-deep"><Grid3x3 size={18} /></button>
        </div>
      )}
    </div>
  );
}
