import { ACESFilmicToneMapping, Box3, Color, PerspectiveCamera, PMREMGenerator, Scene, SRGBColorSpace, Vector3, WebGLRenderer, type Object3D, type Material, type Mesh } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export interface Stage { scene: Scene; camera: PerspectiveCamera; renderer: WebGLRenderer; controls: OrbitControls; /** Called before each picture is drawn, with the seconds since the last one. */ onFrame: (fn: (seconds: number) => void) => void; end: () => void }

/** A canvas with a camera that can be turned by hand. Draws until `end` is called. */
export function openStage(holder: HTMLElement, { shadows = false, background = null as string | null } = {}): Stage {
  const renderer = new WebGLRenderer({ antialias: true, alpha: background === null, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = shadows;
  renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none;outline:none";
  holder.append(renderer.domElement);

  const scene = new Scene();
  if (background) scene.background = new Color(background);
  const maker = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = maker.fromScene(room, 0.04).texture;
  maker.dispose();

  const camera = new PerspectiveCamera(40, 1, 0.01, 2000);
  camera.position.set(2.4, 1.6, 3.2);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;

  const fit = () => {
    const { clientWidth: w, clientHeight: h } = holder;
    if (w === 0 || h === 0) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  fit();
  const watcher = new ResizeObserver(fit);
  watcher.observe(holder);

  const each: ((seconds: number) => void)[] = [];
  let last = performance.now();
  renderer.setAnimationLoop(() => {
    const now = performance.now();
    const seconds = Math.min(0.1, (now - last) / 1000);
    last = now;
    for (const fn of each) fn(seconds);
    controls.update();
    renderer.render(scene, camera);
  });

  return {
    scene, camera, renderer, controls, onFrame: (fn) => { each.push(fn); },
    end: () => {
      renderer.setAnimationLoop(null);
      watcher.disconnect();
      controls.dispose();
      scene.environment?.dispose();
      release(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}

/** Frees what an object holds on the graphics card. */
export function release(root: Object3D): void {
  root.traverse((node) => {
    const mesh = node as Mesh;
    mesh.geometry?.dispose();
    const materials = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).filter(Boolean) as Material[];
    for (const material of materials) {
      for (const value of Object.values(material)) if (value && typeof value === "object" && "isTexture" in value) (value as { dispose: () => void }).dispose();
      material.dispose();
    }
  });
}

/** Loads a 3D object, stands it on the floor in the middle, and scales it to the height asked for. */
export async function loadObject(url: string, height: number): Promise<Object3D> {
  const { scene } = await new GLTFLoader().loadAsync(url);
  const box = new Box3().setFromObject(scene);
  const size = box.getSize(new Vector3());
  const scale = height / Math.max(size.x, size.y, size.z, 1e-6);
  const middle = box.getCenter(new Vector3());
  scene.scale.multiplyScalar(scale);
  scene.position.set(-middle.x * scale, -box.min.y * scale, -middle.z * scale);
  return scene;
}

/** A picture of what is on the stage now. */
export function snapshot({ renderer, scene, camera }: Pick<Stage, "renderer" | "scene" | "camera">, type = "image/png"): Promise<Blob | null> {
  renderer.render(scene, camera);
  return new Promise((resolve) => renderer.domElement.toBlob(resolve, type, 0.92));
}
