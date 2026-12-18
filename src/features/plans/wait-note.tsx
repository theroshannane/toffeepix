"use client";

import { useEffect, useState } from "react";

/** After this long the backup model is usually writing, which is slower. */
const SLOW_AFTER_MS = 50_000;
const TICK_MS = 5_000;

/** What to say while the text model writes. Mount it only while waiting, so it times from the start. */
export function WaitNote({ doing, className }: { doing: string; className: string }) {
  const [start] = useState(() => Date.now());
  const [now, setNow] = useState(start);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);
  const isSlow = now - start >= SLOW_AFTER_MS;
  return (
    <p role="status" className={className}>
      {isSlow ? `${doing}. The AI is busy, so a backup model is writing it, which is slower. Keep this page open; it can take up to two minutes more.` : `${doing}. This usually takes under a minute.`}
    </p>
  );
}
