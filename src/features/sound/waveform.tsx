"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { fileUrl } from "@/client/api";

// Only one sound plays at a time.
let playing: HTMLAudioElement | null = null;

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
const FLAT = Array.from({ length: 72 }, () => 0.3);

interface Props { id: string; title: string; peaks: number[] | null; durationMs: number | null; tall?: boolean }

/** A sound you can see, play and skip through. */
export function Waveform({ id, title, peaks, durationMs, tall }: Props) {
  const audio = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const total = (durationMs ?? 0) / 1000;
  const bars = peaks && peaks.length > 0 ? peaks : FLAT;
  const done = total > 0 ? at / total : 0;

  useEffect(() => {
    const el = audio.current;
    return () => { if (el && playing === el) playing = null; el?.pause(); };
  }, []);

  const toggle = () => {
    const el = audio.current;
    if (!el) return;
    if (!el.paused) return el.pause();
    if (playing && playing !== el) playing.pause();
    playing = el;
    void el.play().catch(() => setIsPlaying(false));
  };
  const seek = (sec: number) => { if (audio.current) audio.current.currentTime = sec; setAt(sec); };

  return (
    <div className="flex items-center gap-3.5">
      <audio ref={audio} src={fileUrl(id)} preload="none" onPlay={() => setIsPlaying(true)} onPause={() => setIsPlaying(false)} onEnded={() => { setIsPlaying(false); setAt(0); }} onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)} />
      <button type="button" onClick={toggle} aria-label={`${isPlaying ? "Pause" : "Play"} ${title}`} className={`grid shrink-0 place-items-center rounded-full bg-ink text-canvas transition-transform duration-150 hover:scale-105 active:scale-95 ${tall ? "size-14" : "size-11"}`}>{isPlaying ? <Pause size={tall ? 22 : 18} fill="currentColor" /> : <Play size={tall ? 22 : 18} fill="currentColor" className="translate-x-px" />}</button>
      <div className={`relative min-w-0 flex-1 rounded-lg has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-accent ${tall ? "h-20" : "h-11"}`}>
        <div aria-hidden="true" className="flex size-full items-center gap-[2px]">
          {bars.map((peak, i) => <span key={i} className={`min-w-0 flex-1 rounded-full ${i / bars.length < done ? "bg-accent" : "bg-white/25"}`} style={{ height: `${Math.max(7, peak * 100)}%` }} />)}
        </div>
        <input type="range" min={0} max={Math.max(0.1, total)} step={0.1} value={Math.min(at, total)} onChange={(e) => seek(Number(e.target.value))} aria-label={`Position in ${title}`} aria-valuetext={`${clock(at)} of ${clock(total)}`} className="absolute inset-0 size-full cursor-pointer opacity-0" />
      </div>
      <span className="nums w-10 shrink-0 text-right text-[13px] text-soft">{clock(isPlaying || at > 0 ? at : total)}</span>
    </div>
  );
}
