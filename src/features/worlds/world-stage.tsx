"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { BoxHelper, CatmullRomCurve3, Group, Raycaster, Vector2, Vector3, type Mesh, type Object3D } from "three";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { fileUrl } from "@/client/api";
import { loadObject, openStage, release, type Stage } from "@/features/three/stage";
import { FIRST_VIEW, type Thing, type Vec3, type View, type World } from "@/lib/world";
import { buildGround, buildShape } from "./build";
import { makeSky, type Sky } from "./sky";

export type Mode = "translate" | "rotate" | "scale";
export interface WorldHandle {
  /** Where the camera is now. */
  look: () => Pick<View, "from" | "to">;
  goTo: (view: Pick<View, "from" | "to">) => void;
  picture: () => Promise<Blob | null>;
  /** Films a move past the saved views, or around the middle when there is only one. */
  film: (views: View[], seconds: number, onProgress: (share: number) => void) => Promise<Blob>;
  /** The whole place as one GLB file. */
  file: () => Promise<Blob>;
  /** A spot on the floor in front of the camera. */
  inFront: () => Vec3;
}

interface Props { world: World; picked: string | null; mode: Mode; walking: boolean; onPick: (id: string | null) => void; onMove: (id: string, change: Pick<Thing, "at" | "turn" | "size">) => void; ref: Ref<WorldHandle> }

const PICTURE: [number, number] = [1344, 768];
const FILM: [number, number] = [1280, 720];
const FPS = 30;
const EYE = 1.65;
const WALK_SPEED = 3.2;
const LOADED_HEIGHT = 1;
const CLICK_SLOP = 5;
const deg = 180 / Math.PI;
const round = (n: number) => Math.round(n * 1000) / 1000;
const spot = (v: Vector3): Vec3 => [round(v.x), round(v.y), round(v.z)];

/** Anything that changes how a thing is built, as opposed to where it stands. */
const recipe = (t: Thing) => `${t.shape}:${t.assetId ?? ""}:${t.shape === "object" ? "" : t.color}`;

interface Placed { node: Group; recipe: string }

export function WorldStage({ world, picked, mode, walking, onPick, onMove, ref }: Props) {
  const holder = useRef<HTMLDivElement>(null);
  const kit = useRef<{ stage: Stage; sky: Sky; gizmo: TransformControls; things: Map<string, Placed>; helper: BoxHelper | null; ground: Mesh | null; isFilming: boolean } | null>(null);
  const calls = useRef({ onPick, onMove, walking });
  const [bad, setBad] = useState(false);
  useEffect(() => { calls.current = { onPick, onMove, walking }; });

  /* ---------- Opening ---------- */

  useEffect(() => {
    const box = holder.current;
    if (!box) return;
    let stage: Stage;
    try { stage = openStage(box, { shadows: true }); } catch { setBad(true); return; }
    const { scene, camera, controls, renderer } = stage;
    const sky = makeSky(scene);
    const gizmo = new TransformControls(camera, renderer.domElement);
    scene.add(gizmo.getHelper());
    const things = new Map<string, Placed>();
    const state = { stage, sky, gizmo, things, helper: null, ground: null, isFilming: false };
    kit.current = state;
    const first = world.views[0] ?? FIRST_VIEW;
    camera.position.set(...first.from);
    controls.target.set(...first.to);
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.maxDistance = 180;
    camera.far = 1500;
    camera.updateProjectionMatrix();

    gizmo.addEventListener("dragging-changed", (e) => { controls.enabled = !e.value; });
    gizmo.addEventListener("mouseUp", () => {
      const node = gizmo.object;
      if (!node) return;
      const id = node.userData.id as string;
      calls.current.onMove(id, { at: spot(node.position), turn: round(node.rotation.y * deg), size: spot(node.scale) });
    });

    /* Choosing a thing by pressing on it. */
    let down = { x: 0, y: 0 };
    const press = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; };
    const lift = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > CLICK_SLOP || gizmo.dragging || gizmo.axis) return;
      const edge = renderer.domElement.getBoundingClientRect();
      const ray = new Raycaster();
      ray.setFromCamera(new Vector2(((e.clientX - edge.left) / edge.width) * 2 - 1, -((e.clientY - edge.top) / edge.height) * 2 + 1), camera);
      const [hit] = ray.intersectObjects([...things.values()].map((t) => t.node), true);
      let node: Object3D | null = hit?.object ?? null;
      while (node && !node.userData.id) node = node.parent;
      calls.current.onPick((node?.userData.id as string | undefined) ?? null);
    };
    renderer.domElement.addEventListener("pointerdown", press);
    renderer.domElement.addEventListener("pointerup", lift);

    /* Walking with the arrow keys or WASD. */
    const held = new Set<string>();
    const isTyping = (e: KeyboardEvent) => /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName);
    const onKey = (e: KeyboardEvent) => {
      if (!calls.current.walking || isTyping(e) || !/^(Arrow|Key[WASD])/.test(e.code)) return;
      e.preventDefault();
      if (e.type === "keydown") held.add(e.code); else held.delete(e.code);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    const ahead = new Vector3();
    const side = new Vector3();
    stage.onFrame((seconds) => {
      sky.tick(seconds, camera.position);
      kit.current?.helper?.update();
      if (!calls.current.walking || held.size === 0 || state.isFilming) return;
      camera.getWorldDirection(ahead).setY(0).normalize();
      side.crossVectors(ahead, camera.up);
      const has = (...codes: string[]) => (codes.some((c) => held.has(c)) ? 1 : 0);
      const step = ahead.clone().multiplyScalar(has("ArrowUp", "KeyW") - has("ArrowDown", "KeyS")).addScaledVector(side, has("ArrowRight", "KeyD") - has("ArrowLeft", "KeyA")).multiplyScalar(WALK_SPEED * seconds);
      camera.position.add(step);
      controls.target.add(step);
    });

    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      gizmo.detach();
      gizmo.dispose();
      stage.end();
      kit.current = null;
    };
    // The stage opens once. Later changes to the world are applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- Keeping it in step with the world ---------- */

  useEffect(() => { kit.current?.sky.set(world.hour, world.weather); }, [world.hour, world.weather]);

  useEffect(() => {
    const k = kit.current;
    if (!k) return;
    const ground = buildGround(world.ground);
    k.stage.scene.add(ground);
    k.ground = ground;
    return () => { k.stage.scene.remove(ground); release(ground); };
  }, [world.ground]);

  useEffect(() => {
    const k = kit.current;
    if (!k) return;
    const wanted = new Set(world.things.map((t) => t.id));
    for (const [id, placed] of k.things) if (!wanted.has(id)) { if (k.gizmo.object === placed.node) k.gizmo.detach(); k.stage.scene.remove(placed.node); release(placed.node); k.things.delete(id); }
    for (const thing of world.things) {
      let placed = k.things.get(thing.id);
      if (placed && placed.recipe !== recipe(thing)) { if (k.gizmo.object === placed.node) k.gizmo.detach(); k.stage.scene.remove(placed.node); release(placed.node); placed = undefined; }
      if (!placed) {
        const node = new Group();
        node.userData.id = thing.id;
        placed = { node, recipe: recipe(thing) };
        k.things.set(thing.id, placed);
        k.stage.scene.add(node);
        if (thing.shape !== "object") node.add(buildShape(thing.shape, thing.color));
        else if (thing.assetId) void loadObject(fileUrl(thing.assetId), LOADED_HEIGHT).then((loaded) => { loaded.traverse((o) => { o.castShadow = true; o.receiveShadow = true; }); node.add(loaded); }).catch(() => node.add(buildShape("box", "#d0d5dd")));
      }
      placed.node.position.set(...thing.at);
      placed.node.rotation.set(0, thing.turn / deg, 0);
      placed.node.scale.set(...thing.size);
    }
  }, [world.things]);

  useEffect(() => {
    const k = kit.current;
    if (!k) return;
    const node = picked ? k.things.get(picked)?.node : undefined;
    if (k.helper) { k.stage.scene.remove(k.helper); k.helper.dispose(); k.helper = null; }
    if (!node) { k.gizmo.detach(); return; }
    k.gizmo.attach(node);
    k.gizmo.setMode(mode);
    k.gizmo.showX = k.gizmo.showZ = mode !== "rotate";
    k.gizmo.showY = true;
    k.helper = new BoxHelper(node, "#2563eb");
    k.stage.scene.add(k.helper);
  }, [picked, mode, world.things]);

  useEffect(() => {
    const k = kit.current;
    if (!k || !walking) return;
    const { camera, controls } = k.stage;
    const ahead = camera.getWorldDirection(new Vector3()).setY(0).normalize();
    camera.position.y = EYE;
    controls.target.copy(camera.position).addScaledVector(ahead, 3);
    k.gizmo.detach();
  }, [walking]);

  /* ---------- Pictures, film and files ---------- */

  useImperativeHandle(ref, (): WorldHandle => {
    const need = () => { if (!kit.current) throw new Error("The 3D view is not open."); return kit.current; };
    /** Hides the handles and outline, and draws at a fixed size, while `work` runs. */
    const clean = async <T,>([w, h]: [number, number], work: (stage: Stage) => Promise<T>): Promise<T> => {
      const k = need();
      const { renderer, camera } = k.stage;
      const box = holder.current!;
      const helpers = [k.gizmo.getHelper(), k.helper].filter((o): o is NonNullable<typeof o> => o !== null);
      const shown = helpers.map((o) => o.visible);
      const ratio = renderer.getPixelRatio();
      for (const o of helpers) o.visible = false;
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      try { return await work(k.stage); } finally {
        helpers.forEach((o, i) => { o.visible = shown[i]!; });
        renderer.setPixelRatio(ratio);
        renderer.setSize(box.clientWidth, box.clientHeight, false);
        camera.aspect = box.clientWidth / box.clientHeight;
        camera.updateProjectionMatrix();
      }
    };
    const look = () => { const { camera, controls } = need().stage; return { from: spot(camera.position), to: spot(controls.target) }; };
    const goTo = (view: Pick<View, "from" | "to">) => { const { camera, controls } = need().stage; camera.position.set(...view.from); controls.target.set(...view.to); controls.update(); };
    return {
      look, goTo,
      inFront: () => { const { camera, controls } = need().stage; const p = controls.target.clone().lerp(camera.position, 0.1); return [round(p.x), 0, round(p.z)]; },
      picture: () => clean(PICTURE, ({ renderer, scene, camera }) => { renderer.render(scene, camera); return new Promise<Blob | null>((resolve) => renderer.domElement.toBlob(resolve, "image/png")); }),
      film: (views, seconds, onProgress) => clean(FILM, async (stage) => {
        const k = need();
        const { camera, controls, renderer } = stage;
        const before = look();
        const type = ["video/mp4;codecs=avc1.42E01E", "video/webm;codecs=vp9", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
        if (!type) throw new Error("This browser cannot record. Try Chrome, Edge or Safari.");
        const path = views.length > 1 ? { from: new CatmullRomCurve3(views.map((v) => new Vector3(...v.from)), false, "catmullrom", 0.4), to: new CatmullRomCurve3(views.map((v) => new Vector3(...v.to)), false, "catmullrom", 0.4) } : null;
        const around = (views[0] ?? before);
        const arm = new Vector3(...around.from).sub(new Vector3(...around.to));
        const at = (t: number) => {
          if (path) { camera.position.copy(path.from.getPoint(t)); controls.target.copy(path.to.getPoint(t)); return; }
          camera.position.copy(arm).applyAxisAngle(camera.up, (t - 0.5) * 0.9).add(new Vector3(...around.to));
          controls.target.set(...around.to);
        };
        const ease = (t: number) => t * t * (3 - 2 * t);
        controls.enabled = false;
        k.isFilming = true;
        at(0);
        const recorder = new MediaRecorder(renderer.domElement.captureStream(FPS), { mimeType: type, videoBitsPerSecond: 12_000_000 });
        const parts: Blob[] = [];
        recorder.ondataavailable = (e) => { if (e.data.size > 0) parts.push(e.data); };
        const ended = new Promise<void>((resolve) => { recorder.onstop = () => resolve(); });
        let begun = 0;
        recorder.start(500);
        await new Promise<void>((resolve) => {
          const step = (now: number) => {
            begun ||= now;
            const t = Math.min(1, (now - begun) / (seconds * 1000));
            at(ease(t));
            onProgress(t);
            if (t < 1) requestAnimationFrame(step); else resolve();
          };
          requestAnimationFrame(step);
        });
        recorder.stop();
        await ended;
        k.isFilming = false;
        controls.enabled = true;
        goTo(before);
        return new Blob(parts, { type: type.split(";")[0] });
      }),
      file: async () => {
        const { GLTFExporter } = await import("three/addons/exporters/GLTFExporter.js");
        const all = new Group();
        for (const { node } of need().things.values()) all.add(node.clone(true));
        const bytes = await new GLTFExporter().parseAsync(all, { binary: true }) as ArrayBuffer;
        return new Blob([bytes], { type: "model/gltf-binary" });
      },
    };
  }, []);

  if (bad) return <p className="grid size-full place-items-center px-8 text-center text-muted">This browser cannot show 3D. Try a newer one, or turn on graphics acceleration.</p>;
  return <div ref={holder} className="absolute inset-0" role="application" aria-label="The place you are building. Drag to look around, press a thing to choose it." />;
}
