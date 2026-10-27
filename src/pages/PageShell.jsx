import React from "react";
import { C } from "../ui";

/* Shared layout for content pages (How it works, Docs, Terms, Privacy, Analytics). */
export default function PageShell({ kicker, title, lede, children, wide }) {
  return (
    <div style={{ maxWidth: wide ? 1180 : 860, margin: "0 auto", padding: "8px 24px 40px" }}>
      {kicker && <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase", color: C.jade }}>{kicker}</div>}
      <h1 style={{ fontSize: "clamp(1.9rem,4.4vw,2.8rem)", fontWeight: 800, letterSpacing: "-0.045em", lineHeight: 1.06, color: C.bone, margin: "8px 0 0" }}>{title}</h1>
      {lede && <p style={{ marginTop: 14, color: C.ash, fontSize: 16, lineHeight: 1.65, maxWidth: "62ch" }}>{lede}</p>}
      <div style={{ marginTop: 28 }}>{children}</div>
    </div>
  );
}

export function Placeholder({ title }) {
  return (
    <PageShell title={title} lede="This page is being moved here from kforge.xyz. Back shortly.">
      <span />
    </PageShell>
  );
}
