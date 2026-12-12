"use client";

import { useState } from "react";
import { api, problem } from "@/client/api";
import { Problem, Spinner } from "@/components/ui";

export function JoinButton({ token }: { token: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const join = () => {
    setBusy(true);
    setError("");
    api(`/invites/${token}/accept`, { json: {} }).then(() => window.location.assign("/home"), (e) => { setBusy(false); setError(problem(e)); });
  };
  return (
    <div className="grid gap-3">
      {error && <Problem>{error}</Problem>}
      <button type="button" className="btn btn-primary min-h-[50px] text-base" disabled={busy} onClick={join}>{busy && <Spinner label="Joining" />}Join the team</button>
    </div>
  );
}
