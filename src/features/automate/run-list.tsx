import { Bot, ChevronRight, Workflow } from "lucide-react";
import Link from "next/link";
import type { RunCard, RunStatus } from "@/client/api";

const SAID: Record<RunStatus, string> = { running: "Working", waiting: "Needs you", done: "Done", failed: "Went wrong", stopped: "Stopped" };
const TONE: Record<RunStatus, string> = { running: "bg-blue-wash text-blue-deep", waiting: "bg-violet-wash text-violet-deep", done: "bg-green-wash text-green-deep", failed: "bg-red-wash text-red-deep", stopped: "bg-[#eef2f7] text-soft" };
const BY = { person: "", schedule: "On schedule", api: "Started by another app", run: "Started by a workflow" } as const;

export const RunBadge = ({ status }: { status: RunStatus }) => <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[13px] font-medium ${TONE[status]}`}>{SAID[status]}</span>;

const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Runs, newest first. */
export function RunList({ runs }: { runs: RunCard[] }) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-[20px] border">{runs.map((run) => { const Icon = run.type === "agent" ? Bot : Workflow; return (
      <li key={run.id}>
        <Link href={`/runs/${run.id}`} className="flex items-center gap-3.5 bg-white px-4 py-3.5 transition-colors hover:bg-paper">
          <Icon size={19} className="shrink-0 text-muted" />
          <span className="min-w-0 flex-1"><span className="block truncate font-medium">{run.title}</span><span className="block truncate text-[13px] text-muted">{[when.format(new Date(run.createdAt)), BY[run.startedBy], run.note].filter(Boolean).join(". ")}</span></span>
          <RunBadge status={run.status} /><ChevronRight size={18} className="hidden shrink-0 text-[#98a2b3] sm:block" />
        </Link>
      </li>); })}</ul>
  );
}
