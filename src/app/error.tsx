"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="grid min-h-dvh place-items-center p-6 text-center"><div><h1 className="caps text-[34px]">Something went wrong</h1><p className="mt-2 mb-6 text-muted">Your work and credits are safe.</p><button type="button" onClick={reset} className="btn btn-primary">Try again</button></div></main>;
}
