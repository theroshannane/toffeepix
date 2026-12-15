// The ToffeePix mark: a wrapped toffee drawn in one line, with a pixel at its centre.
// Source vectors: brand/toffeepix-mark-line.svg and brand/toffeepix-icon.svg (keep them in step).
const MARK_RATIO = 58.8 / 23.2;

export function Logo({ height = 22 }: { height?: number }) {
  return (
    <svg width={Math.round(height * MARK_RATIO)} height={height} viewBox="2.6 20.4 58.8 23.2" aria-hidden="true" className="shrink-0">
      <g fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinejoin="round" strokeLinecap="round">
        <rect x="19" y="22.5" width="26" height="19" rx="7" />
        <path d="M19 32C15 29 11.2 25.6 8.4 25.6 5.4 25.6 4.8 29.6 8.6 32 4.8 34.4 5.4 38.4 8.4 38.4 11.2 38.4 15 35 19 32Z" />
        <path d="M45 32C49 29 52.8 25.6 55.6 25.6 58.6 25.6 59.2 29.6 55.4 32 59.2 34.4 58.6 38.4 55.6 38.4 52.8 38.4 49 35 45 32Z" />
      </g>
      <rect x="28.3" y="28.3" width="7.4" height="7.4" rx="1.2" fill="currentColor" />
    </svg>
  );
}

/** The mark on a toffee square, the way the app shows itself in the top bar. */
export function LogoBadge({ size = 34 }: { size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-[10px] bg-accent text-accent-ink shadow-[inset_0_-2px_0_rgb(120_70_0/50%),inset_0_1px_0_rgb(255_255_255/40%)]" style={{ width: size, height: size }} aria-hidden="true">
      <Logo height={Math.round(size * 0.36)} />
    </span>
  );
}

export function Wordmark() {
  return <span className="inline-flex items-center gap-2.5 text-ink"><LogoBadge /><span className="display text-[19px] font-bold tracking-tight">ToffeePix</span></span>;
}
