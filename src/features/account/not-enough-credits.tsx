"use client";

import Link from "next/link";
import { useMe } from "@/client/hooks";

interface NotEnoughCreditsProps {
  /** Credits the thing costs. */
  need: number;
  /** Credits left. */
  have: number;
  className?: string;
  /** Says what to do instead. Leave it off where the page already says so. */
  hint?: boolean;
}

/** Stands in for a Make button when the price is more than the credits left. Points to buying more only when payments are on. */
export function NotEnoughCredits({ need, have, className = "btn btn-primary", hint = true }: NotEnoughCreditsProps) {
  const { data: me } = useMe();
  const short = Math.max(1, need - have);
  if (me?.connected.payments) {
    return <Link href="/billing" className={className}>Add credits<span className="nums ml-1 font-normal opacity-80">({short} more needed)</span></Link>;
  }
  return (
    <>
      <button type="button" disabled className={className}>Needs <span className="nums">{need}</span> credits</button>
      {hint && <p className="nums text-center text-[13px] text-muted">You have {have}. Buying credits is not open yet, so lower the quality or make fewer.</p>}
    </>
  );
}
