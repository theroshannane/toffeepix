import type { WorldCard } from "@/client/api";
import { footprint, GROUND_COLOR } from "./build";

const MIN_SPAN = 12;
const LEFT_OUT = 90;
const SHAPE = 1.5;

/** The place seen from straight above, like an architect's plan. */
export function PlanDrawing({ world }: { world: Pick<WorldCard, "things" | "ground"> }) {
  const things = world.things.filter((t) => Math.abs(t.at[0]) < LEFT_OUT && Math.abs(t.at[2]) < LEFT_OUT);
  const edges = things.map((t) => { const [w, d] = footprint(t.shape); const half = Math.max(w * t.size[0], d * t.size[2]) / 2; return { left: t.at[0] - half, right: t.at[0] + half, top: t.at[2] - half, bottom: t.at[2] + half }; });
  const [left, right] = [Math.min(...edges.map((e) => e.left), -1), Math.max(...edges.map((e) => e.right), 1)];
  const [top, bottom] = [Math.min(...edges.map((e) => e.top), -1), Math.max(...edges.map((e) => e.bottom), 1)];
  const high = Math.max(MIN_SPAN, bottom - top, (right - left) / SHAPE) * 1.15;
  const wide = high * SHAPE;
  const frame = { x: (left + right - wide) / 2, y: (top + bottom - high) / 2, width: wide, height: high };
  const round = new Set(["tree", "pine", "bush", "plant", "sphere", "cylinder", "cone", "lamp", "person", "rock"]);
  return (
    <svg viewBox={`${frame.x} ${frame.y} ${frame.width} ${frame.height}`} className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect {...frame} fill={GROUND_COLOR[world.ground]} opacity={0.5} />
      {things.map((t, i) => {
        const [w, d] = footprint(t.shape);
        const [fullW, fullD] = [w * t.size[0], d * t.size[2]];
        const place = { transform: `translate(${t.at[0]} ${t.at[2]}) rotate(${-t.turn})`, fill: t.color, stroke: "#1118271f", strokeWidth: high / 300 };
        return round.has(t.shape) ? <ellipse key={i} rx={fullW / 2} ry={fullD / 2} {...place} /> : <rect key={i} x={-fullW / 2} y={-fullD / 2} width={fullW} height={fullD} rx={Math.min(fullW, fullD) * 0.06} {...place} />;
      })}
    </svg>
  );
}
