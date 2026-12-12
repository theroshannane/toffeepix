import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, DirectionalLight, Fog, HemisphereLight, Mesh, Points, PointsMaterial, ShaderMaterial, SphereGeometry, Vector3, type Scene } from "three";
import type { Weather } from "@/lib/world";

/** How the sky looks at some hours. The hours between are blended. */
interface Moment { hour: number; top: string; edge: string; sun: string; light: number; fill: number }
const DAY: Moment[] = [
  { hour: 0, top: "#060a18", edge: "#101a35", sun: "#9db4ff", light: 0.35, fill: 0.25 },
  { hour: 5, top: "#16204a", edge: "#4a4470", sun: "#b9a7d6", light: 0.4, fill: 0.35 },
  { hour: 6.7, top: "#4c74b8", edge: "#ffbf8a", sun: "#ffb27a", light: 2, fill: 0.55 },
  { hour: 9, top: "#3f80d8", edge: "#d3e6f8", sun: "#fff0da", light: 3.2, fill: 0.8 },
  { hour: 13, top: "#2f75d2", edge: "#dcedfb", sun: "#ffffff", light: 3.6, fill: 0.9 },
  { hour: 16.5, top: "#4583d4", edge: "#e6e6e0", sun: "#ffe9c4", light: 3.1, fill: 0.8 },
  { hour: 18.6, top: "#565c9c", edge: "#ff9a5f", sun: "#ff9350", light: 2.1, fill: 0.5 },
  { hour: 19.7, top: "#232759", edge: "#8a5472", sun: "#c98bb0", light: 0.6, fill: 0.35 },
  { hour: 21.5, top: "#080d20", edge: "#151f3f", sun: "#9db4ff", light: 0.35, fill: 0.25 },
  { hour: 24, top: "#060a18", edge: "#101a35", sun: "#9db4ff", light: 0.35, fill: 0.25 },
];

function momentAt(hour: number): { top: Color; edge: Color; sun: Color; light: number; fill: number } {
  const after = Math.max(1, DAY.findIndex((m) => m.hour >= hour));
  const [a, b] = [DAY[after - 1]!, DAY[after]!];
  const t = (hour - a.hour) / (b.hour - a.hour || 1);
  const mix = (x: string, y: string) => new Color(x).lerp(new Color(y), t);
  return { top: mix(a.top, b.top), edge: mix(a.edge, b.edge), sun: mix(a.sun, b.sun), light: a.light + (b.light - a.light) * t, fill: a.fill + (b.fill - a.fill) * t };
}

const FAR = 420;
const GREY = new Color("#aeb6c0");
const HEAVY: Record<Weather, { grey: number; dim: number; near: number; far: number }> = {
  clear: { grey: 0, dim: 1, near: 120, far: 700 }, cloudy: { grey: 0.7, dim: 0.4, near: 80, far: 400 }, fog: { grey: 0.85, dim: 0.3, near: 4, far: 46 }, rain: { grey: 0.8, dim: 0.28, near: 30, far: 190 }, snow: { grey: 0.75, dim: 0.42, near: 24, far: 160 },
};
const DROPS = 2600;
const CLOUD = { wide: 46, high: 22 };

export interface Sky { set: (hour: number, weather: Weather) => void; tick: (seconds: number, around: Vector3) => void }

export function makeSky(scene: Scene): Sky {
  const dome = new Mesh(new SphereGeometry(FAR, 32, 20), new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new Color() }, edge: { value: new Color() }, sun: { value: new Color() }, where: { value: new Vector3() }, glow: { value: 1 } },
    vertexShader: "varying vec3 d; void main() { d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `
      uniform vec3 top, edge, sun, where;
      uniform float glow;
      varying vec3 d;
      void main() {
        float high = pow(clamp(d.y, 0.0, 1.0), 0.55);
        float near = max(dot(normalize(d), where), 0.0);
        gl_FragColor = vec4(mix(edge, top, high) + sun * glow * (pow(near, 700.0) * 1.6 + pow(near, 12.0) * 0.22), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  dome.renderOrder = -1;
  const sun = new DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 160 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  const fill = new HemisphereLight();
  const fog = new Fog(0xffffff);
  scene.fog = fog;

  const spots = new Float32Array(DROPS * 3);
  for (let i = 0; i < DROPS; i++) spots.set([(Math.random() - 0.5) * CLOUD.wide, Math.random() * CLOUD.high, (Math.random() - 0.5) * CLOUD.wide], i * 3);
  const drops = new Points(new BufferGeometry().setAttribute("position", new BufferAttribute(spots, 3)), new PointsMaterial({ size: 0.05, transparent: true, opacity: 0.7, depthWrite: false, color: "#ffffff" }));
  const stars = new Points(new BufferGeometry(), new PointsMaterial({ size: 1.4, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false, blending: AdditiveBlending, color: "#ffffff" }));
  const high = new Float32Array(700 * 3);
  for (let i = 0; i < 700; i++) { const a = Math.random() * Math.PI * 2; const y = 0.08 + Math.random() * 0.92; const r = Math.sqrt(1 - y * y); high.set([Math.cos(a) * r * FAR * 0.95, y * FAR * 0.95, Math.sin(a) * r * FAR * 0.95], i * 3); }
  stars.geometry.setAttribute("position", new BufferAttribute(high, 3));
  drops.frustumCulled = false;
  scene.add(dome, sun, sun.target, fill, drops, stars);

  let falling: Weather = "clear";
  return {
    set(hour, weather) {
      falling = weather;
      const now = momentAt(hour);
      const heavy = HEAVY[weather];
      const grey = GREY.clone().multiplyScalar(0.25 + now.fill * 0.75);
      const [top, edge] = [now.top.lerp(grey, heavy.grey), now.edge.lerp(grey, heavy.grey)];
      const isNight = hour < 5.6 || hour > 20;
      const turn = isNight ? Math.PI * 0.3 : ((hour - 6) / 12) * Math.PI;
      const where = new Vector3(Math.cos(turn) * 0.9, Math.max(0.12, Math.sin(turn)), 0.45).normalize();
      const { uniforms } = dome.material;
      uniforms.top!.value = top; uniforms.edge!.value = edge; uniforms.sun!.value = now.sun; uniforms.where!.value = where; uniforms.glow!.value = isNight ? 0.25 : heavy.dim;
      sun.color = now.sun; sun.intensity = now.light * heavy.dim; sun.position.copy(where).multiplyScalar(70);
      fill.color = top.clone().lerp(new Color("#ffffff"), 0.5); fill.groundColor = new Color("#6b6459"); fill.intensity = now.fill * 1.5;
      fog.color = edge; fog.near = heavy.near; fog.far = heavy.far;
      scene.environmentIntensity = now.fill * (0.35 + heavy.dim * 0.3);
      drops.visible = weather === "rain" || weather === "snow";
      (drops.material as PointsMaterial).size = weather === "snow" ? 0.09 : 0.035;
      (stars.material as PointsMaterial).opacity = isNight ? 0.85 * heavy.dim : 0;
    },
    tick(seconds, around) {
      dome.position.copy(around);
      stars.position.copy(around);
      if (!drops.visible) return;
      drops.position.set(around.x, 0, around.z);
      const speed = falling === "snow" ? 1.4 : 14;
      const array = drops.geometry.attributes.position!;
      for (let i = 0; i < DROPS; i++) {
        const y = array.getY(i) - speed * seconds;
        array.setY(i, y < 0 ? y + CLOUD.high : y);
        if (falling === "snow") array.setX(i, array.getX(i) + Math.sin(i + y) * 0.2 * seconds);
      }
      array.needsUpdate = true;
    },
  };
}
