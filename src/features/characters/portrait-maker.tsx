"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api, problem, type Estimate, type Job, type JobDetail } from "@/client/api";
import { isActive, refreshWork } from "@/client/hooks";
import { Problem, Spinner } from "@/components/ui";
import { inCredits } from "@/features/gallery/frames";

const POLL_MS = 2_500;
const SHAPE = { kind: "image", quality: "standard", aspect: "4:5", durationSec: 0 } as const;

interface Props { name: string; appearance: string; clothing: string; onMade: (assetId: string) => void }

/** Makes a first picture of someone from their description. */
export function PortraitMaker({ name, appearance, clothing, onMade }: Props) {
  const client = useQueryClient();
  const [jobId, setJobId] = useState<string | null>(null);
  const used = useRef<string | null>(null);
  const price = useQuery({ queryKey: ["estimate", SHAPE, "portrait"], queryFn: () => api<Estimate>("/estimate", { json: SHAPE }) });
  const job = useQuery({ queryKey: ["job", jobId], queryFn: () => api<JobDetail>(`/jobs/${jobId}`), enabled: jobId !== null, refetchInterval: (q) => (q.state.data && !isActive(q.state.data) ? false : POLL_MS) });
  const make = useMutation({
    mutationFn: () => api<Job[]>("/jobs", { json: { ...SHAPE, prompt: `Portrait photograph of ${name.trim() || "one person"}. ${appearance.trim()}${clothing.trim() ? `. Wearing ${clothing.trim()}` : ""}. Head and shoulders, looking at the camera, plain pale background, soft even daylight, natural skin, sharp focus.`, idempotencyKey: crypto.randomUUID() } }),
    onSuccess: ([made]) => { setJobId(made!.id); refreshWork(client); },
  });
  const assetId = job.data?.asset?.id ?? null;
  useEffect(() => { if (assetId && used.current !== assetId) { used.current = assetId; onMade(assetId); refreshWork(client); } }, [assetId, onMade, client]);

  const busy = make.isPending || (jobId !== null && (!job.data || isActive(job.data)));
  const ready = appearance.trim().length >= 10 && price.data?.enough;
  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={() => make.mutate()} disabled={!ready || busy} className="btn btn-plain w-full">{busy ? <Spinner label="Making a portrait" /> : <Sparkles size={18} />}{busy ? "Making a portrait" : jobId ? "Make another" : "Make a portrait"}{!busy && price.data?.model ? `, ${inCredits(price.data.credits)}` : ""}</button>
      {appearance.trim().length < 10 && <p className="text-[13px] text-muted">Describe how they look first.</p>}
      {price.data && !price.data.enough && <p className="text-[13px] text-muted">You have {inCredits(price.data.balance)}.</p>}
      {make.isError && <Problem>{problem(make.error)}</Problem>}
      {job.data?.status === "failed" && <Problem>{job.data.error} Your credits were returned.</Problem>}
    </div>
  );
}
