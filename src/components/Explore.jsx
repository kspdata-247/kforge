import React, { useState, useMemo } from "react";
import {
  C, MONO, fmtTokens, fmtKas, fmtPricePerToken, spotPricePerToken, marketCap,
  progress, toTokens, timeAgo, fmtUsd,
} from "../ui";
import { TokenAvatar, PhasePill, ProgressBar, Change } from "./Bits";

const FILTERS = [
  ["all", "All"],
  ["curve", "On curve"],
  ["ready", "Ready to graduate"],
  ["pool", "Pools"],
];

const SORTS = [
  ["mcap", "Market cap"],
  ["progress", "Progress"],
  ["volume", "Volume 24h"],
  ["change", "24h change"],
  ["raised", "KAS raised"],
  ["price", "Price"],
  ["new", "Newest"],
];

// price-change timeframes for the table, grid and sort (Trending stays on 24h)
const TF_KEY = { "5m": "change5m", "1h": "change1h", "6h": "change6h", "24h": "change24h" };

export default function Explore({ tokens, loading, onOpen, onForge, kasUsd = 0, forgeText = "Forge the first one →" }) {
  const [mode, setMode] = useState("table"); // table is default for main list
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("mcap");
  const [tf, setTf] = useState("24h");
  const [q, setQ] = useState("");

  // A token's identity: human tokens carry an id, agent tokens only their curve id.
  const key = (t) => t.id || t.rungCovId;
  // Fill a row up to 3 from ordered sources, never repeating a token (or one in `skip`).
  const fillTo3 = (sources, skip = new Set()) => {
    const out = [], seen = new Set(skip);
    for (const src of sources) for (const t of src) {
      if (out.length >= 3) return out;
      if (!seen.has(key(t))) { out.push(t); seen.add(key(t)); }
    }
    return out;
  };
  const byMcap = (list) => [...list].sort((a, b) => marketCap(b) - marketCap(a));

  // Top gainers: the real gainers first (positive 24h change, and from 5 Nov 2026 14:00 UTC 500+ KAS
  // of 24h volume, so one small trade can't put a quiet token on top). On a quiet day the row is
  // topped up with other rising tokens, then by market cap, so it always shows three.
  const trending = useMemo(() => {
    const guard = Date.now() >= Date.UTC(2026, 10, 5, 14, 0, 0);
    const byChange = (list) => [...list].sort((a, b) => b.change24h - a.change24h);
    const rising = tokens.filter((t) => typeof t.change24h === "number" && t.change24h > 0);
    return fillTo3([
      byChange(rising.filter((t) => !guard || (t.volume24h || 0) >= 500 * 1e8)),
      byChange(rising),
      byMcap(tokens),
    ]);
  }, [tokens]);

  // Most traded: by 24h volume, then all-time volume, then market cap; never repeating a top gainer.
  const mostTraded = useMemo(() => {
    const skip = new Set(trending.map(key));
    return fillTo3([
      [...tokens].filter((t) => (t.volume24h || 0) > 0).sort((a, b) => (b.volume24h || 0) - (a.volume24h || 0)),
      [...tokens].filter((t) => (t.volume || 0) > 0).sort((a, b) => (b.volume || 0) - (a.volume || 0)),
      byMcap(tokens),
    ], skip);
  }, [tokens, trending]);

  const shown = useMemo(() => {
    let rows = tokens.filter((t) => {
      const graduated = t.phase === "Graduated";
      const ready = !graduated && t.sold >= t.curveSupply;
      if (filter === "curve") return !graduated && !ready;
      if (filter === "ready") return ready;
      if (filter === "pool") return graduated;
      return true;
    });
    if (q.trim()) {
      const s = q.trim().toLowerCase();
      rows = rows.filter(
        (t) => t.name.toLowerCase().includes(s) || t.ticker.toLowerCase().includes(s)
      );
    }
    const by = {
      mcap: (a, b) => marketCap(b) - marketCap(a),
      progress: (a, b) => progress(b) - progress(a),
      volume: (a, b) => (b.volume24h || 0) - (a.volume24h || 0),
      change: (a, b) => (typeof b[TF_KEY[tf]] === "number" ? b[TF_KEY[tf]] : -1e9) - (typeof a[TF_KEY[tf]] === "number" ? a[TF_KEY[tf]] : -1e9),
      raised: (a, b) => (b.accumulated || 0) - (a.accumulated || 0),
      price: (a, b) => spotPricePerToken(b) - spotPricePerToken(a),
      new: (a, b) => 0,
    }[sort];
    return [...rows].sort(by);
  }, [tokens, filter, sort, q, tf]);

  const TrendingGrid = () => (
    <div style={{ marginBottom: 32 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
        <span style={{ fontSize: 18 }}>🔥</span>
        <span style={{ fontSize: 16, fontWeight: 800, color: C.bone, letterSpacing: "-0.02em" }}>Trending</span>
      </div>
      {[["Top gainers · 24h", trending], ["Most traded · 24h", mostTraded]].filter(([, list]) => list.length > 0).map(([label, list]) => (
      <div key={label} style={{ marginBottom: 18 }}>
      <div style={{ fontSize: 11.5, fontWeight: 700, color: C.ash, textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 8 }}>{label}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(300px,1fr))", gap: 14 }}>
        {list.map((t) => {
          const prog = progress(t);
          return (
            <button key={t.id || t.rungCovId} onClick={() => onOpen(t)} style={{
              background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14,
              padding: 16, cursor: "pointer", textAlign: "left", display: "block", width: "100%",
            }}
              onMouseEnter={(e) => (e.currentTarget.style.borderColor = C.jadeDim)}
              onMouseLeave={(e) => (e.currentTarget.style.borderColor = C.line)}>
              <div style={{ display: "flex", gap: 12, alignItems: "flex-start", marginBottom: 14 }}>
                <TokenAvatar t={t} size={52} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: C.bone, marginBottom: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.name}</div>
                  <div style={{ fontSize: 12, color: C.ash, fontFamily: MONO }}>${t.ticker}{t.imported && <span style={{ marginLeft: 6, color: C.amber, fontWeight: 700 }}>Imported</span>}</div>
                </div>
                <PhasePill phase={t.phase} sold={t.sold} curveSupply={t.curveSupply} />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ fontSize: 11.5, color: C.ash }}>Market cap</span>
                <span style={{ fontSize: 13, fontFamily: MONO, color: C.bone, fontWeight: 600 }}>{fmtKas(marketCap(t), 0)} KAS</span>
              </div>
              <ProgressBar value={prog} />
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 7 }}>
                <span style={{ fontSize: 11.5, color: C.ashDim }}>{fmtTokens(toTokens(t.sold))} / {fmtTokens(toTokens(t.curveSupply))}</span>
                <span style={{ fontSize: 11.5, color: prog >= 1 ? C.amber : C.ash }}>{Math.round(prog * 100)}%</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10, paddingTop: 10, borderTop: `1px solid ${C.line}` }}>
                <span style={{ fontSize: 11.5, color: C.ash }}>24h <Change v={t.change24h} /></span>
                <span style={{ fontSize: 12, fontFamily: MONO, color: t.volume24h ? C.bone : C.ashDim, fontWeight: 600 }}>{t.volume24h ? "Vol " + fmtKas(t.volume24h, 0) + " KAS" : "No volume"}</span>
              </div>
            </button>
          );
        })}
      </div>
      </div>
      ))}
    </div>
  );

  return (
    <div>
      {tokens.length > 0 && <TrendingGrid />}
      {/* All tokens */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
        <span style={{ fontSize: 16, fontWeight: 800, color: C.bone, letterSpacing: "-0.02em" }}>All tokens</span>
      </div>
      {/* controls */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        gap: 12, marginBottom: 18, flexWrap: "wrap",
      }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          {FILTERS.map(([k, l]) => (
            <button key={k} onClick={() => setFilter(k)} style={{
              fontSize: 13, fontWeight: 600, padding: "7px 13px", borderRadius: 8,
              border: `1px solid ${filter === k ? C.jadeDim : "transparent"}`, cursor: "pointer",
              background: filter === k ? C.jadeDim : C.panel,
              color: filter === k ? C.jade : C.ash,
            }}>{l}</button>
          ))}
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…"
            style={{
              background: C.panel, border: `1px solid ${C.line}`, borderRadius: 8,
              color: C.bone, fontSize: 13, padding: "7px 12px", outline: "none", width: 150,
            }} />
          <select value={sort} onChange={(e) => setSort(e.target.value)} style={{
            background: C.panel, border: `1px solid ${C.line}`, borderRadius: 8,
            color: C.ash, fontSize: 13, padding: "7px 10px", outline: "none", cursor: "pointer",
          }}>
            {SORTS.map(([k, l]) => <option key={k} value={k} style={{ background: C.panel }}>{l}</option>)}
          </select>
          <div style={{ display: "flex", background: C.panel, borderRadius: 8, padding: 3, gap: 2 }} title="Price change timeframe">
            {["5m", "1h", "6h", "24h"].map((k) => (
              <button key={k} onClick={() => setTf(k)} style={{
                fontSize: 12.5, fontWeight: 600, padding: "6px 10px", borderRadius: 6,
                border: "none", cursor: "pointer",
                background: tf === k ? C.line : "transparent",
                color: tf === k ? C.bone : C.ash,
              }}>{k}</button>
            ))}
          </div>
          <div style={{ display: "flex", background: C.panel, borderRadius: 8, padding: 3, gap: 2 }}>
            {[["table", "Table"], ["grid", "Grid"]].map(([k, l]) => (
              <button key={k} onClick={() => setMode(k)} style={{
                fontSize: 12.5, fontWeight: 600, padding: "6px 12px", borderRadius: 6,
                border: "none", cursor: "pointer",
                background: mode === k ? C.line : "transparent",
                color: mode === k ? C.bone : C.ash,
              }}>{l}</button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <Empty>Loading tokens…</Empty>
      ) : shown.length === 0 ? (
        <Empty>
          No tokens here yet.{" "}
          <button onClick={onForge} style={{
            background: "none", border: "none", color: C.jade, cursor: "pointer",
            fontSize: "inherit", fontWeight: 600, padding: 0,
          }}>{forgeText}</button>
        </Empty>
      ) : mode === "table" ? (
        <TokenTable tf={tf} rows={shown} onOpen={onOpen} kasUsd={kasUsd} />
      ) : (
        <TokenGrid tf={tf} rows={shown} onOpen={onOpen} />
      )}
    </div>
  );
}

function Empty({ children }) {
  return (
    <div style={{
      padding: 56, textAlign: "center", color: C.ash, fontSize: 14,
      background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14,
    }}>{children}</div>
  );
}

/* ================================ TABLE =================================== */
function TokenTable({ rows, onOpen, kasUsd, tf = "24h" }) {
  const th = {
    fontSize: 11, color: C.ash, textTransform: "uppercase", letterSpacing: "0.06em",
    fontWeight: 600, padding: "0 14px 10px", textAlign: "right", whiteSpace: "nowrap",
  };
  const td = {
    padding: "13px 14px", textAlign: "right", fontFamily: MONO, fontSize: 13.5,
    color: C.bone, whiteSpace: "nowrap",
  };
  return (
    <div style={{
      background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14, overflow: "hidden",
    }}>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 760 }}>
          <thead>
            <tr style={{ borderBottom: `1px solid ${C.line}` }}>
              <th style={{ ...th, textAlign: "left", paddingLeft: 18 }}>Token</th>
              <th style={th}>Price</th>
              <th style={th}>{tf}</th>
              <th style={th}>Market cap</th>
              <th style={{ ...th, textAlign: "left", minWidth: 150 }}>Progress</th>
              <th style={th}>Volume 24h</th>
              <th style={th}>Trades</th>
              <th style={th}>Holders</th>
              <th style={th}>Liquidity</th>
              <th style={{ ...th, paddingRight: 18 }}>Phase</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t, i) => {
              const p = progress(t);
              return (
                <tr key={t.id || t.rungCovId} onClick={() => onOpen(t)} style={{
                  cursor: "pointer",
                  borderBottom: i === rows.length - 1 ? "none" : `1px solid ${C.line}`,
                }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = C.panel2)}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
                  <td style={{ ...td, textAlign: "left", paddingLeft: 18 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <TokenAvatar t={t} size={36} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{
                          fontFamily: "inherit", fontSize: 14.5, fontWeight: 700, color: C.bone,
                          overflow: "hidden", textOverflow: "ellipsis", maxWidth: 190,
                        }}>{t.name}</div>
                        <div style={{ fontSize: 12, color: C.ash, fontFamily: MONO }}>${t.ticker}{t.imported && <span style={{ marginLeft: 6, color: C.amber, fontWeight: 700 }}>Imported</span>}</div>
                      </div>
                    </div>
                  </td>
                  <td style={td}>
                    <Dual kas={fmtPricePerToken(spotPricePerToken(t))}
                          usd={fmtUsd(spotPricePerToken(t), kasUsd)} />
                  </td>
                  <td style={td}><Change v={t[TF_KEY[tf]]} /></td>
                  <td style={td}>
                    <Dual kas={fmtKas(marketCap(t), 0)} usd={fmtUsd(marketCap(t), kasUsd)} />
                  </td>
                  <td style={{ ...td, textAlign: "left", minWidth: 150 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <div style={{ flex: 1, maxWidth: 110 }}><ProgressBar value={p} /></div>
                      <span style={{ fontSize: 12, color: p >= 1 ? C.amber : C.ash, minWidth: 34 }}>
                        {Math.round(p * 100)}%
                      </span>
                    </div>
                  </td>
                  <td style={td}>
                    {t.volume24h ? <Dual kas={fmtKas(t.volume24h, 0)} usd={fmtUsd(t.volume24h, kasUsd)} /> : "—"}
                  </td>
                  <td style={td}>{t.trades24h || "—"}</td>
                  <td style={td}>{t.holders || "—"}</td>
                  <td style={td}>
                    {(() => { const v = t.phase === "Graduated" ? t.poolKas : t.accumulated;
                      return v ? <Dual kas={fmtKas(v, 0)} usd={fmtUsd(v, kasUsd)} /> : "—"; })()}
                  </td>
                  <td style={{ ...td, paddingRight: 18 }}>
                    <PhasePill phase={t.phase} sold={t.sold} curveSupply={t.curveSupply} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ================================ GRID ==================================== */
function Dual({ kas, usd }) {
  return (
    <div style={{ lineHeight: 1.3 }}>
      <div>{kas}</div>
      {usd && <div style={{ fontSize: 11, color: C.ashDim }}>&asymp; {usd}</div>}
    </div>
  );
}

export function TokenGrid({ rows, onOpen, tf = "24h" }) {
  return (
    <div className="kf-grid" style={{
      display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(320px,1fr))", gap: 14,
    }}>
      {rows.map((t) => {
        const p = progress(t);
        return (
          <button key={t.id || t.rungCovId} onClick={() => onOpen(t)} style={{
            background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14,
            padding: 16, cursor: "pointer", textAlign: "left", display: "block", width: "100%",
          }}
            onMouseEnter={(e) => (e.currentTarget.style.borderColor = C.jadeDim)}
            onMouseLeave={(e) => (e.currentTarget.style.borderColor = C.line)}>
            <div style={{ display: "flex", gap: 12, alignItems: "flex-start", marginBottom: 14 }}>
              <TokenAvatar t={t} size={52} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{
                  fontSize: 15, fontWeight: 700, color: C.bone, marginBottom: 2,
                  overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                }}>{t.name}</div>
                <div style={{ fontSize: 12, color: C.ash, fontFamily: MONO }}>${t.ticker}{t.imported && <span style={{ marginLeft: 6, color: C.amber, fontWeight: 700 }}>Imported</span>}</div>
              </div>
              <PhasePill phase={t.phase} sold={t.sold} curveSupply={t.curveSupply} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <span style={{ fontSize: 11.5, color: C.ash }}>Market cap</span>
              <span style={{ fontSize: 13, fontFamily: MONO, color: C.bone, fontWeight: 600 }}>
                {fmtKas(marketCap(t), 0)} KAS
              </span>
            </div>
            <ProgressBar value={p} />
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 7 }}>
              <span style={{ fontSize: 11.5, color: C.ashDim }}>
                {fmtTokens(toTokens(t.sold))} / {fmtTokens(toTokens(t.curveSupply))}
              </span>
              <span style={{ fontSize: 11.5, color: p >= 1 ? C.amber : C.ash }}>
                {Math.round(p * 100)}%
              </span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10, paddingTop: 10, borderTop: `1px solid ${C.line}` }}>
              <span style={{ fontSize: 11.5, color: C.ash }}>{tf} <Change v={t[TF_KEY[tf]]} /></span>
              <span style={{ fontSize: 12, fontFamily: MONO, color: t.volume24h ? C.bone : C.ashDim, fontWeight: 600 }}>
                {t.volume24h ? "Vol " + fmtKas(t.volume24h, 0) + " KAS" : "No volume"}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
