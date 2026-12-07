import React, { useEffect, useState, useCallback } from "react";
import { C, MONO, fmtKas, fmtUsd } from "../ui";
import { TokenAvatar, PhasePill } from "./Bits";
import { useProfiles, WalletLabel } from "../profiles";

const API = import.meta.env.VITE_API_BASE || (import.meta.env.VITE_NETWORK === "mainnet" ? "https://api.kforge.xyz" : "https://api-test.kforge.xyz");

/**
 * Rankings: which tokens are moving and which creators have earned, read from the Kaspa
 * network. Protocol-wide figures (value locked, volume, fees, buybacks, burns) live on the
 * Analytics page.
 */
export default function Leaderboard({ kasUsd = 0, onOpenToken, onOpenCreator, onBack, scope = "creators" }) {
  const [tab, setTab] = useState("tokens");
  const [tokens, setTokens] = useState([]);
  const [creators, setCreators] = useState([]);
  const [loading, setLoading] = useState(true);
  const profiles = useProfiles(creators.map((c) => c.wallet));

  const load = useCallback(() => {
    const j = (path) => fetch(`${API}${path}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    // scope (KForge Agents): "creators" is exactly the original request; "agents" and "all" add agent tokens
    const list = scope === "agents" ? j("/v6/agents/tokens")
      : scope === "all" ? Promise.all([j("/v6/tokens"), j("/v6/agents/tokens")]).then(([x, y]) => [...(x || []), ...(y || [])])
      : j("/v6/tokens");
    Promise.all([list, j(scope === "creators" ? "/v6/analytics" : `/v6/analytics?scope=${scope}`)])
      .then(([list, a]) => {
        if (!Array.isArray(list)) return;
        const stats = Object.fromEntries(((a && a.tokens) || []).map((t) => [t.token, t]));
        const rows = list.map((v) => {
          const s = stats[v.rungCovId] || {};
          const pool = v.pool || null;
          return {
            id: v.rungCovId, rungCovId: v.rungCovId, name: v.name, ticker: v.ticker, image: v.image,
            phase: pool ? "Graduated" : (v.sold >= v.curveSupply ? "Terminal" : "OnCurve"),
            sold: v.sold, curveSupply: v.curveSupply,
            volume24hKas: v.volume24h || 0, volumeKas: s.volume || v.volume || 0, feesKas: s.fees || 0,
            liquidityKas: pool ? pool.kasReserve : (v.curveValue || 0),
            holders: v.holders || 0, creator: v.creatorAddress || "",
          };
        });
        rows.sort((x, y) => (y.volume24hKas - x.volume24hKas) || (y.volumeKas - x.volumeKas));
        setTokens(rows);
        const by = {};
        for (const t of rows) {
          if (!t.creator) continue;
          const c = by[t.creator] || (by[t.creator] = { wallet: t.creator, tokensLaunched: 0, tokensGraduated: 0, volumeKas: 0, feesEarnedKas: 0 });
          c.tokensLaunched += 1;
          if (t.phase === "Graduated") c.tokensGraduated += 1;
          c.volumeKas += t.volumeKas;
          c.feesEarnedKas += Math.floor(t.feesKas * 0.4);
        }
        setCreators(Object.values(by).sort((x, y) => (y.feesEarnedKas - x.feesEarnedKas) || (y.volumeKas - x.volumeKas)));
      })
      .finally(() => setLoading(false));
  }, [scope]);

  useEffect(() => {
    load();
    const tick = () => { if (!document.hidden) load(); };
    document.addEventListener("visibilitychange", tick);
    const iv = setInterval(tick, 30000);
    return () => { clearInterval(iv); document.removeEventListener("visibilitychange", tick); };
  }, [load]);

  const toAnalytics = (e) => { e.preventDefault(); window.location.hash = "#/analytics"; window.scrollTo(0, 0); };

  return (
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "0 24px 80px" }}>
      <button onClick={onBack} style={{
        background: "none", border: "none", color: C.ash, cursor: "pointer",
        fontSize: 13.5, padding: "18px 0", display: "block",
      }}>Back</button>

      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: 12, margin: "0 0 22px" }}>
        <h1 style={{ fontSize: 30, fontWeight: 800, letterSpacing: "-0.03em", color: C.bone, margin: 0 }}>Leaderboard</h1>
        <a href="#/analytics" onClick={toAnalytics} style={{ fontSize: 13.5, color: C.jade, textDecoration: "none" }}>
          Protocol stats are on the Analytics page →
        </a>
      </div>

      <div style={{ display: "flex", gap: 3, background: C.base, borderRadius: 9, padding: 3, marginBottom: 16, width: "fit-content" }}>
        {[["tokens", "Tokens"], ["creators", "Creators"]].map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} style={{
            fontSize: 13, fontWeight: 600, padding: "7px 16px", borderRadius: 7, border: "none", cursor: "pointer",
            background: tab === k ? C.line : "transparent", color: tab === k ? C.bone : C.ash,
          }}>{label}</button>
        ))}
      </div>

      {loading ? (
        <Box>Loading…</Box>
      ) : tab === "tokens" ? (
        tokens.length === 0 ? <Box>No tokens yet.</Box> : (
          <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14, overflow: "hidden" }}>
            {tokens.map((t, i) => (
              <button key={t.id} onClick={() => onOpenToken?.(t.rungCovId)} style={rowStyle(i)}>
                <Rank n={i + 1} />
                <TokenAvatar t={t} size={34} />
                <span style={{ minWidth: 140 }}>
                  <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: C.bone, fontFamily: MONO }}>{t.name}</span>
                  <span style={{ fontSize: 12, color: C.ash, fontFamily: MONO }}>${t.ticker}</span>
                </span>
                <PhasePill phase={t.phase} sold={t.sold} curveSupply={t.curveSupply} />
                <span style={{ flex: 1 }} />
                <Cell label="24h" value={`${fmtKas(t.volume24hKas, 0)} KAS`} sub={fmtUsd(t.volume24hKas || 0, kasUsd)} accent={t.volume24hKas > 0} />
                <Cell label="Liquidity" value={`${fmtKas(t.liquidityKas, 0)} KAS`} sub={fmtUsd(t.liquidityKas || 0, kasUsd)} />
                <Cell label="Holders" value={String(t.holders)} />
              </button>
            ))}
          </div>
        )
      ) : creators.length === 0 ? <Box>No creators yet.</Box> : (
        <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14, overflow: "hidden" }}>
          {creators.map((c, i) => (
            <button key={c.wallet} onClick={() => onOpenCreator?.(c.wallet)} style={rowStyle(i)}>
              <Rank n={i + 1} />
              <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                <WalletLabel wallet={c.wallet} profiles={profiles} size={13} link={false} />
              </span>
              <Cell label="Launched" value={`${c.tokensLaunched}`} sub={`${c.tokensGraduated} graduated`} />
              <Cell label="Volume" value={`${fmtKas(c.volumeKas, 0)} KAS`} sub={fmtUsd(c.volumeKas || 0, kasUsd)} />
              <Cell label="Fees earned" value={`${fmtKas(c.feesEarnedKas, 2)} KAS`} sub={fmtUsd(c.feesEarnedKas || 0, kasUsd)} accent />
            </button>
          ))}
        </div>
      )}

      <p style={{ fontSize: 12.5, color: C.ashDim, marginTop: 14, lineHeight: 1.55, maxWidth: "76ch" }}>
        Rankings are read from the Kaspa network. Creator fees are 40% of every trading fee, on the curve and in the
        pool: what has been paid to the creator's fee wallet plus what is still building up.
      </p>
    </div>
  );
}

const rowStyle = (i) => ({
  width: "100%", display: "flex", alignItems: "center", gap: 13,
  padding: "12px 16px", background: "none", cursor: "pointer",
  border: "none", borderTop: i === 0 ? "none" : `1px solid ${C.line}`,
  textAlign: "left",
});

function Rank({ n }) {
  return <span style={{ minWidth: 24, fontSize: 13, fontFamily: MONO, color: n <= 3 ? C.amber : C.ashDim }}>{n}</span>;
}

function Cell({ label, value, sub, accent }) {
  return (
    <span style={{ minWidth: 104, textAlign: "right" }}>
      <span style={{ display: "block", fontSize: 10.5, color: C.ashDim }}>{label}</span>
      <span style={{ fontSize: 13, fontFamily: MONO, color: accent ? C.amber : C.bone }}>{value}</span>
      {sub && <span style={{ display: "block", fontSize: 10.5, color: C.ashDim }}>{sub}</span>}
    </span>
  );
}

function Box({ children }) {
  return (
    <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14,
      padding: "34px 20px", textAlign: "center", color: C.ash, fontSize: 14 }}>{children}</div>
  );
}
