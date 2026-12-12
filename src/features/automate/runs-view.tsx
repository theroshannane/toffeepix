"use client";

import Link from "next/link";
import { problem } from "@/client/api";
import { useRuns } from "@/client/hooks";
import { Empty, Problem } from "@/components/ui";
import { PageHead } from "@/features/shell/shell";
import { RunList } from "./run-list";

export function RunsView() {
  const { data, isPending, isError, error, refetch } = useRuns();
  return (
    <>
      <PageHead title="Everything that has run">Workflows and agents, newest first.</PageHead>
      {isError ? <Problem onRetry={() => void refetch()}>{problem(error)}</Problem>
        : isPending ? <div className="developing h-64 rounded-[22px]" aria-busy="true" aria-label="Loading" />
        : data.length === 0 ? <Empty title="Nothing has run yet" action={<Link href="/workflows" className="btn btn-primary">Set up a workflow</Link>}>Start a workflow or give an agent a task, and it shows here.</Empty>
        : <RunList runs={data} />}
    </>
  );
}
