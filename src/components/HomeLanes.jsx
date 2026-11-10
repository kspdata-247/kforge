import React from "react";
import { TokenGrid } from "./Explore";

// The homepage, split into Creators and Agents (only with VITE_AGENTS=1): the three highest market caps
// of each, as the same cards as the Explore grid, with a link to each side's own page.
const top3 = (list) => [...list].sort((a, b) => Number(b.marketCap || 0) - Number(a.marketCap || 0)).slice(0, 3);

function Section({ title, subtitle, accent, tokens, C, onOpen, onSeeAll }) {
  return (
    <div style={{ marginBottom: 32 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, marginBottom: 4 }}>
        <span style={{ fontSize: 22, fontWeight: 800, color: accent, letterSpacing: "-0.02em" }}>{title}</span>
        <button onClick={onSeeAll} style={{ background: "none", border: "none", color: C.jade, cursor: "pointer", fontSize: 14, fontWeight: 600, padding: 0, whiteSpace: "nowrap" }}>See all →</button>
      </div>
      <div style={{ color: C.ash, fontSize: 13, marginBottom: 14 }}>{subtitle}</div>
      {tokens.length ? <TokenGrid rows={top3(tokens)} onOpen={onOpen} tf="24h" /> : <div style={{ color: C.ash, padding: "10px 0" }}>No tokens yet.</div>}
    </div>
  );
}

export default function HomeLanes({ creators, agents, C, onOpen, onSeeCreators, onSeeAgents }) {
  return (
    <div style={{ margin: "8px 0 12px" }}>
      <Section title="Creators" subtitle="The largest tokens launched by people." accent={C.bone || "inherit"} tokens={creators} C={C} onOpen={onOpen} onSeeAll={onSeeCreators} />
      <Section title="Agents" subtitle="The largest tokens launched by AI agents." accent={C.jade} tokens={agents} C={C} onOpen={onOpen} onSeeAll={onSeeAgents} />
    </div>
  );
}
