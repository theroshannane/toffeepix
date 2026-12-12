"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Hand } from "lucide-react";
import { useState } from "react";
import { api, problem, type Asset } from "@/client/api";
import { refreshWork } from "@/client/hooks";
import { Problem, Spinner, Ticket } from "@/components/ui";
import { ContactSheet } from "@/features/gallery/contact-sheet";
import { framesFromAssets } from "@/features/gallery/frames";
import type { Ask } from "@/lib/workflow";

interface Props { runId: string; step?: string; from: string; ask: Ask; files: Asset[]; balance: number }

/** A run stopped to ask something. Nothing more happens until it is answered. */
export function AskCard({ runId, step, from, ask, files, balance }: Props) {
  const client = useQueryClient();
  const [text, setText] = useState("");
  const answer = useMutation({
    mutationFn: (yes: boolean) => api(`/runs/${runId}/answer`, { json: { step, yes, text } }),
    onSuccess: () => { refreshWork(client); for (const key of ["run", "runs"]) void client.invalidateQueries({ queryKey: [key] }); },
  });
  const busy = answer.isPending || answer.isSuccess;
  const shown = (ask.files ?? []).flatMap((id) => files.find((f) => f.id === id) ?? []);
  const isQuestion = ask.why === "question";
  return (
    <section aria-label="It needs you" className="rise card overflow-hidden border-violet/30">
      <div className="flex items-center gap-2.5 bg-violet-wash px-5 py-3 text-sm font-medium text-violet-deep"><Hand size={18} />{from} {ask.why === "money" ? "wants to spend credits" : isQuestion ? "has a question" : "wants your yes"}</div>
      <div className="grid gap-4 p-5">
        <p className="text-[17px] leading-relaxed whitespace-pre-wrap">{ask.text}</p>
        {shown.length > 0 && <ContactSheet bare frames={framesFromAssets(shown)} />}
        {ask.why === "money" && ask.credits !== undefined && <Ticket credits={ask.credits} label="This one thing" note={`${balance} in hand, ${Math.max(0, balance - ask.credits)} after`} tone="violet" />}
        {ask.why !== "money" && <textarea aria-label={isQuestion ? "Your answer" : "A note, if you like"} className="input" rows={2} maxLength={2000} value={text} placeholder={isQuestion ? "Your answer" : "A note, if you like"} onChange={(e) => setText(e.target.value)} />}
        {answer.isError && <Problem>{problem(answer.error)}</Problem>}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => answer.mutate(true)} disabled={busy || (isQuestion && text.trim() === "")} className="btn btn-violet">{busy && <Spinner label="Answering" />}{isQuestion ? "Answer" : ask.why === "money" ? "Yes, spend it" : "Yes, carry on"}</button>
          {!isQuestion && <button type="button" onClick={() => answer.mutate(false)} disabled={busy} className="btn btn-quiet">No</button>}
        </div>
      </div>
    </section>
  );
}
