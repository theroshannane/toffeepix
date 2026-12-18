import { Sparkle } from "lucide-react";
import { PLANS, type PlanId } from "@/lib/plans";

const ORDER: PlanId[] = ["free", "creator", "pro", "studio", "business"];
const EXAMPLE_IMAGE = 5;
const EXAMPLE_VIDEO = 25;

/** Each plan's card top has its own colour, so the five read apart at a glance. Pro is toffee, the one we suggest. */
const HEAD: Record<PlanId, { bg: string; soft: string }> = {
  free: { bg: "bg-[linear-gradient(160deg,#2a2a31,#141417)] text-ink", soft: "text-soft" },
  creator: { bg: "bg-[linear-gradient(160deg,#28477f,#111a30)] text-ink", soft: "text-[#c5d3ee]" },
  pro: { bg: "bg-[linear-gradient(160deg,#ffc24a,#d88a0c)] text-accent-ink", soft: "text-accent-ink/75" },
  studio: { bg: "bg-[linear-gradient(160deg,#6d52d9,#271a5c)] text-ink", soft: "text-[#d8cffb]" },
  business: { bg: "bg-[linear-gradient(160deg,#c93c86,#4d1131)] text-ink", soft: "text-[#f6cde2]" },
};

interface Props { current?: PlanId; action: (plan: PlanId) => React.ReactNode }

/** Prices with what they buy in plain terms: standard images, or short videos. */
export function PlanCards({ current, action }: Props) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {ORDER.map((id) => {
        const p = PLANS[id];
        const head = HEAD[id];
        const images = Math.floor(p.credits / EXAMPLE_IMAGE);
        const videos = Math.floor(p.credits / EXAMPLE_VIDEO);
        return (
          <li key={id} className={`flex flex-col overflow-hidden rounded-[20px] border bg-surface ${id === "pro" ? "border-accent/50 shadow-[0_20px_50px_-24px_rgb(255_178_31/45%)]" : "border-line"}`}>
            <div className={`flex flex-col p-5 ${head.bg}`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[26px] font-bold">{p.name}</h3>
                {current === id ? <span className="rounded-md bg-black/30 px-2 py-0.5 text-[12px] font-semibold">Your plan</span> : id === "pro" && <span className="rounded-md bg-black/15 px-2 py-0.5 text-[12px] font-semibold">Most chosen</span>}
              </div>
              <p className={`text-sm ${head.soft}`}>{p.forWhom}</p>
              <p className="nums mt-5"><span className="display text-[36px] leading-none font-bold">${p.usd}</span>{p.usd > 0 && <span className={`ml-1.5 text-sm ${head.soft}`}>for 30 days</span>}</p>
              <p className={`nums mt-1 min-h-5 text-sm ${head.soft}`}>{p.inr > 0 ? `Charged as ₹${p.inr.toLocaleString("en-IN")} in rupees` : "No card needed"}</p>
              <div className="mt-5">{action(id)}</div>
            </div>
            <ul className="nums space-y-2 p-5 text-[14px]">
              <li className="flex items-center gap-2"><Sparkle size={15} className={`shrink-0 fill-current ${id === "pro" ? "text-accent" : "text-ink"}`} aria-hidden="true" /><span><strong className={`font-semibold ${id === "pro" ? "text-accent" : ""}`}>{p.credits.toLocaleString("en-US")} credits</strong><span className="text-muted">{id === "free" ? " once" : " / 30 days"}</span></span></li>
              <li className="ml-[7px] border-l border-field pl-4 text-soft">{images.toLocaleString("en-US")} standard images</li>
              <li className="ml-[7px] border-l border-field pl-4 text-soft">or {videos} five-second {videos === 1 ? "video" : "videos"}</li>
              <li className="pt-2 text-soft">{p.brands} {p.brands === 1 ? "brand" : "brands"}, {p.storageMb >= 1000 ? `${p.storageMb / 1000} GB` : `${p.storageMb} MB`} storage</li>
              <li className="text-soft">{p.maxActiveJobs} jobs at once</li>
            </ul>
          </li>
        );
      })}
    </ul>
  );
}
