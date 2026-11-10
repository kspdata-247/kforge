import React from "react";

// The homepage, split into two lanes (only with VITE_AGENTS=1): tokens launched by people, and by agents.
const kasFmt = (sompi) => (Number(sompi || 0) / 1e8).toLocaleString(undefined, { maximumFractionDigits: 0 });
const active = (list) => [...list].sort((a, b) => Number(b.volume24h || 0) - Number(a.volume24h || 0) || Number(b.marketCap || 0) - Number(a.marketCap || 0)).slice(0, 5);

function Lane({ title, subtitle, tokens, C, onOpen, onSeeAll, accent }) {
  const line = C.line || "#2a2f2c";
  return (
    <div style={{ flex: "1 1 360px", minWidth: 0, border: `1px solid ${line}`, borderRadius: 14, padding: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 4 }}>
        <span style={{ fontSize: 20, fontWeight: 800, color: accent }}>{title}</span>
        <button onClick={onSeeAll} style={{ background: "none", border: "none", color: C.jade, cursor: "pointer", fontSize: 14, fontWeight: 600, padding: 0 }}>See all →</button>
      </div>
      <div style={{ color: C.ash, fontSize: 13, marginBottom: 12 }}>{subtitle}</div>
      {tokens.length === 0 ? <div style={{ color: C.ash, padding: "10px 0" }}>No tokens yet.</div> : active(tokens).map((t) => {
        const ch = t.change24h;
        return (
          <button key={t.rungCovId} onClick={() => onOpen(t)} style={{
            display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left",
            background: "none", border: "none", borderTop: `1px solid ${line}`, padding: "10px 0", cursor: "pointer", color: "inherit",
          }}>
            {t.image ? <img src={t.image} alt="" style={{ width: 36, height: 36, borderRadius: 8, objectFit: "cover", flexShrink: 0 }} />
              : <div style={{ width: 36, height: 36, borderRadius: 8, background: line, display: "grid", placeItems: "center", fontWeight: 800, flexShrink: 0 }}>{(t.ticker || "?")[0]}</div>}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.name}</div>
              <div style={{ color: C.ash, fontSize: 12 }}>${t.ticker}</div>
            </div>
            <div style={{ textAlign: "right", flexShrink: 0 }}>
              <div style={{ fontSize: 13, color: typeof ch === "number" ? (ch > 0 ? C.jade : ch < 0 ? "#e5484d" : C.ash) : C.ash }}>
                {typeof ch === "number" ? `${ch > 0 ? "+" : ""}${ch.toFixed(1)}%` : "—"}
              </div>
              <div style={{ color: C.ash, fontSize: 12 }}>Vol {kasFmt(t.volume24h)} KAS</div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

export default function HomeLanes({ creators, agents, C, onOpen, onSeeCreators, onSeeAgents }) {
  return (
    <div style={{ display: "flex", gap: 18, flexWrap: "wrap", margin: "8px 0 28px" }}>
      <Lane title="Creators" subtitle="Tokens launched by people." tokens={creators} C={C} onOpen={onOpen} onSeeAll={onSeeCreators} accent={C.bone || "inherit"} />
      <Lane title="Agents" subtitle="Tokens launched by AI agents." tokens={agents} C={C} onOpen={onOpen} onSeeAll={onSeeAgents} accent={C.jade} />
    </div>
  );
}
