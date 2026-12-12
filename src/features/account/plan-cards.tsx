import { PLANS, type PlanId } from "@/lib/plans";

const ORDER: PlanId[] = ["free", "creator", "pro", "studio", "business"];
const EXAMPLE_IMAGE = 5;
const EXAMPLE_VIDEO = 25;

interface Props { current?: PlanId; action: (plan: PlanId) => React.ReactNode }

/** Prices with what they buy in plain terms: standard images, or short videos. */
export function PlanCards({ current, action }: Props) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {ORDER.map((id) => {
        const p = PLANS[id];
        const main = id === "pro";
        return (
          <li key={id} className={`flex flex-col rounded-[22px] p-5 ${main ? "bg-ink text-white shadow-lift" : "card"}`}>
            <div className="flex items-center justify-between gap-2"><h3 className="text-lg">{p.name}</h3>{current === id && <span className="rounded-full bg-green-wash px-2.5 py-0.5 text-[12px] font-medium text-green-deep">Your plan</span>}</div>
            <p className={`text-sm xl:min-h-[42px] ${main ? "text-[#c4cad6]" : "text-muted"}`}>{p.forWhom}</p>
            <p className="nums mt-4"><span className="display text-[34px] leading-none font-semibold">${p.usd}</span>{p.usd > 0 && <span className={`ml-1.5 text-sm ${main ? "text-[#c4cad6]" : "text-muted"}`}>for 30 days</span>}</p>
            <p className={`nums mt-1 min-h-5 text-sm ${main ? "text-[#c4cad6]" : "text-muted"}`}>{p.inr > 0 ? `₹${p.inr.toLocaleString("en-IN")} in India` : "No card needed"}</p>
            <ul className="nums mt-4 mb-6 space-y-1.5 text-[14px]">
              <li><strong className="font-semibold">{p.credits.toLocaleString("en-US")} credits</strong>{id === "free" ? ", once" : ""}</li>
              <li>{Math.floor(p.credits / EXAMPLE_IMAGE)} standard images</li>
              <li>or {Math.floor(p.credits / EXAMPLE_VIDEO)} five-second {Math.floor(p.credits / EXAMPLE_VIDEO) === 1 ? "video" : "videos"}</li>
              <li>{p.brands} {p.brands === 1 ? "brand" : "brands"}, {p.storageMb >= 1000 ? `${p.storageMb / 1000} GB` : `${p.storageMb} MB`} storage</li>
            </ul>
            <div className="mt-auto">{action(id)}</div>
          </li>
        );
      })}
    </ul>
  );
}
