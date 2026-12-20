import { Brush, Clapperboard, Expand, Eraser, Footprints, Mountain, Palette, Rotate3d, Scaling, Scissors, Sparkles, Sun, TimerReset, WandSparkles, AudioLines, Captions, type LucideIcon } from "lucide-react";

export const TOOL_ICON: Record<string, LucideIcon> = {
  change: WandSparkles, repaint: Brush, erase: Eraser, background: Mountain, light: Sun, restyle: Palette, angle: Rotate3d, expand: Expand, upscale: Sparkles, cutout: Scissors, motion: Footprints,
  "clip-change": WandSparkles, "clip-extend": TimerReset, "clip-shape": Scaling, "clip-sharpen": Sparkles, "clip-lips": AudioLines, "clip-real": Clapperboard, "clip-captions": Captions,
};
