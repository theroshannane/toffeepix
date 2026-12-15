import { Mic, Music } from "lucide-react";

const SHOTS = [
  { src: "/frames/02.webp", seconds: 5, line: "Some mornings start early.", grow: "sm:flex-[5]" },
  { src: "/frames/01.webp", seconds: 4, line: "Some start slowly.", grow: "sm:flex-[4]" },
  { src: "/frames/04.webp", seconds: 4, line: "", grow: "sm:flex-[4]" },
  { src: "/frames/06.webp", seconds: 6, line: "All of them end at the table.", grow: "sm:flex-[6]" },
];
const WAVE = Array.from({ length: 96 }, (_, i) => Math.round(24 + 46 * Math.abs(Math.sin(i / 4.1)) * Math.abs(Math.sin(i / 17 + 0.6)) + 18 * Math.abs(Math.sin(i * 1.7))));

/** A short film laid out the way the studio shows it: pictures, words, music. */
export function FilmStrip() {
  return (
    <figure className="light-table overflow-hidden rounded-[30px] p-4 sm:p-6">
      <div className="flex flex-col gap-2">
        <ol className="grid grid-cols-2 gap-2 sm:flex">
          {SHOTS.map((s, i) => (
            <li key={s.src} className={`flex min-w-0 flex-col gap-2 ${s.grow}`}>
              <span className="relative block overflow-hidden rounded-xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.src} alt="" width={640} height={400} loading="lazy" className="h-32 w-full object-cover sm:h-52" />
                <span className="nums absolute inset-x-0 top-0 flex justify-between bg-[linear-gradient(180deg,rgb(11_18_32/62%),transparent)] px-3 pt-2 pb-6 text-[13px] font-medium text-white"><span>0{i + 1}</span><span>{s.seconds} s</span></span>
              </span>
              <span className={`flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 py-1 text-[13px] leading-tight ${s.line ? "bg-accent-wash text-accent-deep" : "bg-surface/60 max-sm:invisible"}`}>{s.line && <><Mic size={13} className="shrink-0" aria-hidden="true" />{s.line}</>}</span>
            </li>
          ))}
        </ol>
        <div className="flex h-11 items-center gap-2.5 rounded-lg bg-green-wash px-3 text-[13px] text-green-deep"><Music size={14} className="shrink-0" aria-hidden="true" /><span className="shrink-0">Soft piano</span><span aria-hidden="true" className="flex h-full min-w-0 flex-1 items-center gap-[2px] overflow-hidden py-2">{WAVE.map((h, i) => <span key={i} className={`flex-1 rounded-full bg-green/45 ${i % 2 === 1 ? "max-sm:hidden" : ""}`} style={{ height: `${h}%` }} />)}</span></div>
      </div>
      <figcaption className="sr-only">An example film of four shots with spoken lines and music.</figcaption>
    </figure>
  );
}
