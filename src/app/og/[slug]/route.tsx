import { ImageResponse } from "next/og";
import { findLanding } from "@/content/landing";
import { CATEGORY_LABEL } from "@/lib/landing";

const size = { width: 1200, height: 630 };

/** The card shown when one tool page is shared: its own heading, drawn from text. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  const page = findLanding((await params).slug);
  if (!page) return new Response("Not found", { status: 404 });
  const heading = page.h1;
  const kicker = CATEGORY_LABEL[page.category];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "72px 80px", background: "radial-gradient(90% 120% at 50% -10%, #3a2408 0%, #09090b 60%)", color: "#fafafa", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 64, height: 64, borderRadius: 16, background: "#ffb21f", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 40, fontWeight: 800, color: "#09090b" }}>T</div>
          <div style={{ fontSize: 40, fontWeight: 700 }}>ToffeePix</div>
          <div style={{ marginLeft: 12, fontSize: 26, color: "#ffb21f", textTransform: "uppercase" }}>{kicker}</div>
        </div>
        <div style={{ fontSize: heading.length > 48 ? 64 : 76, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2, textTransform: "uppercase", display: "flex" }}>{heading}</div>
        <div style={{ fontSize: 30, color: "#c4c4cc" }}>Price shown before you make. Failed work is free.</div>
      </div>
    ),
    { ...size, headers: { "Cache-Control": "public, max-age=86400" } },
  );
}
