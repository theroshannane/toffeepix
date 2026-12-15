import Link from "next/link";

export default function NotFound() {
  return <main className="grid min-h-dvh place-items-center p-6 text-center"><div><h1 className="caps text-[34px]">This page is not here</h1><p className="mt-2 mb-6 text-muted">It may have moved, or the link may be wrong.</p><Link href="/home" className="btn btn-primary">Go to the studio</Link></div></main>;
}
