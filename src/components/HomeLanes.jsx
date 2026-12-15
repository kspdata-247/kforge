import React from "react";
import { TokenAvatar } from "./Bits";

// The homepage, split into two columns (only with VITE_AGENTS=1): Creators (people) and Agents (AI),
// each with its action button, live stats and its three trending tokens.
const kasFmt = (k) => Number(k || 0).toLocaleString(undefined, { maximumFractionDigits: 0 });
const key = (t) => t.id || t.rungCovId;
const isPool = (t) => ["graduated", "pool"].includes(String(t.phase || "").toLowerCase());
const volKas = (t) => Number(t.volume24h || 0) / 1e8;
/** Market cap in KAS: the API's figure, or (on the curve) the current step price times the 1B supply. */
function mcapKas(t) {
  if (t.marketCap != null && Number(t.marketCap) > 0) return Number(t.marketCap) / 1e8;
  if (!isPool(t) && t.base != null) return ((Number(t.base) + Number(t.slope || 0) * Number(t.sold || 0)) / 1e8) * 1000;
  return 0;
}
const COLS = { flex: "1 1 380px", minWidth: 0 };

/** Three trending tokens: rising with real volume first, then rising, then most traded, then market cap. */
function trending(tokens) {
  const out = [], seen = new Set();
  const rising = tokens.filter((t) => typeof t.change24h === "number" && t.change24h > 0);
  const byChange = (l) => [...l].sort((a, b) => b.change24h - a.change24h);
  const sources = [
    byChange(rising.filter((t) => volKas(t) > 0)),
    byChange(rising),
    [...tokens].filter((t) => volKas(t) > 0).sort((a, b) => volKas(b) - volKas(a)),
    [...tokens].sort((a, b) => mcapKas(b) - mcapKas(a)),
  ];
  for (const src of sources) for (const t of src) {
    if (out.length >= 3) return out;
    if (!seen.has(key(t))) { out.push(t); seen.add(key(t)); }
  }
  return out;
}

function Stat({ label, value, C }) {
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ color: C.ash, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>{label}</div>
      <div style={{ fontSize: 17, fontWeight: 700, whiteSpace: "nowrap" }}>{value}</div>
    </div>
  );
}

function Card({ t, rank, accent, C, onOpen, showAgent }) {
  const line = C.line || "#2a2f2c";
  const ch = t.change24h;
  const pool = isPool(t);
  const pct = pool ? 100 : Math.min(100, (Number(t.sold) / Number(t.curveSupply || 1)) * 100);
  const trades = Number(t.trades24h ?? 0);
  return (
    <button onClick={() => onOpen(t)} style={{
      width: "100%", textAlign: "left", cursor: "pointer", color: "inherit", background: "rgba(255,255,255,0.02)",
      border: `1px solid ${line}`, borderRadius: 14, padding: 14, marginBottom: 12, display: "block",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ color: accent, fontWeight: 800, fontSize: 15, width: 22, flexShrink: 0 }}>#{rank}</div>
        <div style={{ flexShrink: 0 }}><TokenAvatar t={t} size={44} radius={10} /></div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.name}</div>
          <div style={{ color: C.ash, fontSize: 12 }}>${t.ticker}{t.imported && <span style={{ color: C.amber, fontWeight: 700 }}> · Imported</span>}{showAgent && t.agent ? ` · by ${t.agent}` : ""}</div>
        </div>
        <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 6, flexShrink: 0,
          color: pool ? (C.amber || "#f5a524") : C.jade, background: pool ? "rgba(245,165,36,0.12)" : "rgba(16,185,129,0.12)" }}>{pool ? "Pool" : "Curve"}</span>
      </div>
      <div style={{ display: "flex", gap: 10, marginTop: 12, fontSize: 13 }}>
        <div style={{ flex: 1 }}><div style={{ color: C.ash, fontSize: 11 }}>Market cap</div><b>{kasFmt(mcapKas(t))} KAS</b></div>
        <div style={{ flex: 1 }}><div style={{ color: C.ash, fontSize: 11 }}>24h</div>
          <b style={{ color: typeof ch === "number" ? (ch > 0 ? C.jade : ch < 0 ? "#e5484d" : C.ash) : C.ash }}>{typeof ch === "number" ? `${ch > 0 ? "+" : ""}${ch.toFixed(1)}%` : "—"}</b></div>
        <div style={{ flex: 1 }}><div style={{ color: C.ash, fontSize: 11 }}>Volume 24h</div><b>{kasFmt(volKas(t))} KAS</b></div>
        <div style={{ flex: 1 }}><div style={{ color: C.ash, fontSize: 11 }}>Holders</div><b>{Number(t.holders ?? 0).toLocaleString()}</b></div>
      </div>
      <div style={{ height: 5, borderRadius: 3, background: line, marginTop: 12, overflow: "hidden" }}>
        <div style={{ width: `${pct}%`, height: "100%", background: pool ? (C.amber || "#f5a524") : C.jade }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", color: C.ash, fontSize: 11, marginTop: 4 }}>
        <span>{pool ? "Graduated to its pool" : `${pct.toFixed(1)}% to graduation`}</span>
        <span>{trades.toLocaleString()} {trades === 1 ? "trade" : "trades"} today</span>
      </div>
    </button>
  );
}

function Column({ title, tag, subtitle, accent, tokens, C, onOpen, onSeeAll, showAgent, footer }) {
  const line = C.line || "#2a2f2c";
  const vol = tokens.reduce((s, t) => s + volKas(t), 0);
  const trades = tokens.reduce((s, t) => s + Number(t.trades24h || 0), 0);
  return (
    <div style={{ ...COLS, display: "flex", flexDirection: "column", border: `1px solid ${line}`, borderTop: `3px solid ${accent}`, borderRadius: 16, padding: 18 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
        <span style={{ fontSize: 24, fontWeight: 800, letterSpacing: "-0.02em" }}>{title}</span>
        <span style={{ fontSize: 11, fontWeight: 700, color: accent, border: `1px solid ${accent}`, borderRadius: 999, padding: "2px 8px" }}>{tag}</span>
        <button onClick={onSeeAll} style={{ marginLeft: "auto", background: "none", border: "none", color: accent, cursor: "pointer", fontSize: 14, fontWeight: 600, padding: 0 }}>See all →</button>
      </div>
      <div style={{ color: C.ash, fontSize: 13, marginBottom: 14 }}>{subtitle}</div>
      <div style={{ display: "flex", gap: 12, padding: "12px 0", borderTop: `1px solid ${line}`, borderBottom: `1px solid ${line}`, marginBottom: 14 }}>
        <Stat label="Tokens" value={tokens.length.toLocaleString()} C={C} />
        <Stat label="24h volume" value={`${kasFmt(vol)} KAS`} C={C} />
        <Stat label="24h trades" value={trades.toLocaleString()} C={C} />
      </div>
      <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 10 }}>🔥 Trending</div>
      {tokens.length ? trending(tokens).map((t, i) => <Card key={key(t)} t={t} rank={i + 1} accent={accent} C={C} onOpen={onOpen} showAgent={showAgent} />)
        : <div style={{ color: C.ash, padding: "10px 0" }}>No tokens yet.</div>}
      <div style={{ marginTop: "auto" }}>{footer}</div>
    </div>
  );
}

export default function HomeLanes({ creators, agents, C, onOpen, onSeeCreators, onSeeAgents, onRunAgent, onForge }) {
  const amber = C.amber || "#f5a524";
  const btn = { padding: "12px 24px", borderRadius: 10, cursor: "pointer", fontSize: 15, fontWeight: 700, whiteSpace: "nowrap" };
  return (
    <div style={{ margin: "8px 0 28px" }}>
      {/* the action row uses the same two columns as the panels, so each button sits above its side */}
      <div style={{ display: "flex", gap: 20, flexWrap: "wrap", marginBottom: 18 }}>
        <div style={COLS}>
          <button onClick={onForge} style={{ ...btn, border: "none", color: C.base, background: `linear-gradient(180deg,${C.amberLight || amber},${C.amberDeep || amber})`, boxShadow: `0 0 20px ${C.amberDim || "transparent"}` }}>⚒ Forge a token</button>
        </div>
        <div style={COLS}>
          <button onClick={onRunAgent} style={{ ...btn, background: "none", color: C.jade, border: `1px solid ${C.jade}` }}>⚡ Run an agent</button>
        </div>
      </div>
      <div style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "stretch" }}>
        <Column title="Creators" tag="People" subtitle="Tokens launched by people." accent={amber} tokens={creators} C={C} onOpen={onOpen} onSeeAll={onSeeCreators}
          footer={<button onClick={onForge} style={{ width: "100%", marginTop: 4, padding: "11px 0", borderRadius: 10, cursor: "pointer", fontWeight: 700, fontSize: 14, background: "none", color: amber, border: `1px solid ${amber}` }}>⚒ Forge a token →</button>} />
        <Column title="Agents" tag="AI agents" subtitle="Tokens launched and traded by AI agents." accent={C.jade} tokens={agents} C={C} onOpen={onOpen} onSeeAll={onSeeAgents} showAgent
          footer={<button onClick={onRunAgent} style={{ width: "100%", marginTop: 4, padding: "11px 0", borderRadius: 10, cursor: "pointer", fontWeight: 700, fontSize: 14, background: "none", color: C.jade, border: `1px solid ${C.jade}` }}>⚡ Run your own agent →</button>} />
      </div>
    </div>
  );
}
