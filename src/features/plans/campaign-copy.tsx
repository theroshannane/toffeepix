"use client";

import { Copy } from "lucide-react";
import type { Campaign } from "@/client/api";
import { useSay } from "@/components/ui";

export function CampaignCopy({ campaign }: { campaign: Campaign }) {
  const say = useSay();
  const copy = (text: string) => void navigator.clipboard.writeText(text).then(() => say("Copied"), () => say("Could not copy", "bad"));
  return (
    <section aria-labelledby="copy" className="mb-12">
      <h2 id="copy" className="mb-4 text-2xl">The words</h2>
      <p className="display max-w-3xl text-xl leading-snug font-medium text-[#344054]">{campaign.positioning}</p>
      <dl className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">{campaign.audiences.map((a) => <div key={a.name} className="border-l-2 border-violet pl-4"><dt className="font-semibold">{a.name}</dt><dd className="text-muted">{a.insight}</dd></div>)}</dl>
      <div className="mt-7 grid gap-4 lg:grid-cols-3">
        {campaign.concepts.map((c) => (
          <article key={c.name} className="card flex flex-col p-5">
            <p className="text-sm font-medium text-violet-deep">{c.name}</p>
            <p className="mt-3 text-muted">{c.hook}</p>
            <h3 className="mt-1 text-xl">{c.headline}</h3>
            <p className="mt-2">{c.body}</p>
            <div className="mt-auto flex items-center justify-between gap-3 pt-5"><span className="rounded-full bg-ink px-4 py-1.5 text-sm font-medium text-white">{c.cta}</span><button type="button" className="btn btn-quiet btn-small" onClick={() => copy(`${c.hook}\n\n${c.headline}\n\n${c.body}\n\n${c.cta}`)}><Copy size={16} />Copy<span className="sr-only"> {c.name}</span></button></div>
          </article>
        ))}
      </div>
      <details className="card mt-4 p-5"><summary className="display font-medium">Video script</summary><p className="mt-3 max-w-3xl whitespace-pre-wrap">{campaign.script}</p></details>
      <div className="mt-4 rounded-2xl bg-paper p-5 text-sm">
        <p className="font-semibold">Check these before you publish</p>
        {campaign.factsUsed.length > 0 ? <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">{campaign.factsUsed.map((f) => <li key={f}>{f}</li>)}</ul> : <p className="mt-1 text-muted">No product facts were used.</p>}
      </div>
    </section>
  );
}
