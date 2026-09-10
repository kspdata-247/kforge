import React, { useEffect, useState, useCallback } from "react";
import { C, MONO, fmtKas, fmtUsd } from "../ui";
import { TokenAvatar, PhasePill } from "./Bits";
import { useProfiles, WalletLabel } from "../profiles";

const API = import.meta.env.VITE_API_BASE || "https://api-test.kforge.xyz";

/**
 * Protocol activity in one place: what is locked, what traded, which tokens are moving
 * and which creators have earned.
 *
 * TVL is shown split rather than blended. KAS in a graduated pool is liquidity you can
 * trade against; KAS accumulated on a curve is committed to a token that has not
 * graduated yet. One number covering both would overstate how much is actually
 * tradeable.
 */
export default function Leaderboard({ kasUsd = 0, onOpenToken, onOpenCreator, onBack }) {
  const [tab, setTab] = useState("tokens");
  const [stats, setStats] = useState(null);
  const [tokens, setTokens] = useState([]);
  const [creators, setCreators] = useState([]);
  const [loading, setLoading] = useState(true);
  const profiles = useProfiles(creators.map((c) => c.wallet));

  const load = useCallback(() => {
    const j = (path) => fetch(`${API}${path}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    Promise.all([j("/stats"), j("/leaderboard/tokens"), j("/leaderboard/creators")])
      .then(([s, t, c]) => {
        if (s) setStats(s);
        if (t) setTokens(t.tokens || []);
        if (c) setCreators(c.creators || []);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
    const tick = () => { if (!document.hidden) load(); };
    document.addEventListener("visibilitychange", tick);
    const iv = setInterval(tick, 30000);
    return () => { clearInterval(iv); document.removeEventListener("visibilitychange", tick); };
  }, [load]);

  return (
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "0 24px 80px" }}>
      <button onClick={onBack} style={{
        background: "none", border: "none", color: C.ash, cursor: "pointer",
        fontSize: 13.5, padding: "18px 0", display: "block",
      }}>Back</button>

      <h1 style={{ fontSize: 30, fontWeight: 800, letterSpacing: "-0.03em",
        color: C.bone, margin: "0 0 22px" }}>Leaderboard</h1>

      <div style={{ display: "grid", gap: 14, marginBottom: 26,
        gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))" }}>
        <Stat label="Pool liquidity" value={`${fmtKas(stats?.poolLiquidityKas || 0, 0)} KAS`}
              sub={fmtUsd(stats?.poolLiquidityKas || 0, kasUsd)} accent />
        <Stat label="Locked on curves" value={`${fmtKas(stats?.curveLockedKas || 0, 0)} KAS`}
              sub={fmtUsd(stats?.curveLockedKas || 0, kasUsd)} />
        <Stat label="Volume 24h" value={`${fmtKas(stats?.volume24hKas || 0, 0)} KAS`}
              sub={`${stats?.trades24h || 0} trades`} />
        <Stat label="Tokens" value={String(stats?.tokens ?? 0)}
              sub={`${stats?.graduated ?? 0} graduated`} />
      </div>

      <div style={{ display: "flex", gap: 3, background: C.base, borderRadius: 9,
        padding: 3, marginBottom: 16, width: "fit-content" }}>
        {[["tokens", "Tokens"], ["creators", "Creators"]].map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} style={{
            fontSize: 13, fontWeight: 600, padding: "7px 16px", borderRadius: 7,
            border: "none", cursor: "pointer",
            background: tab === k ? C.line : "transparent",
            color: tab === k ? C.bone : C.ash,
          }}>{label}</button>
        ))}
      </div>

      {loading && !stats ? (
        <Box>Loading…</Box>
      ) : tab === "tokens" ? (
        tokens.length === 0 ? <Box>No tokens yet.</Box> : (
          <div style={{ background: C.panel, border: `1px solid ${C.line}`,
            borderRadius: 14, overflow: "hidden" }}>
            {tokens.map((t, i) => (
              <button key={t.id} onClick={() => onOpenToken?.(t.rungCovId)} style={rowStyle(i)}>
                <Rank n={i + 1} />
                <TokenAvatar t={t} size={34} />
                <span style={{ minWidth: 140 }}>
                  <span style={{ display: "block", fontSize: 14, fontWeight: 700,
                    color: C.bone, fontFamily: MONO }}>{t.name}</span>
                  <span style={{ fontSize: 12, color: C.ash, fontFamily: MONO }}>${t.ticker}</span>
                </span>
                <PhasePill phase={t.phase} sold={t.sold} curveSupply={t.curveSupply} />
                <span style={{ flex: 1 }} />
                <Cell label="24h" value={`${fmtKas(t.volume24hKas, 0)} KAS`} accent={t.volume24hKas > 0} />
                <Cell label="Liquidity" value={`${fmtKas(t.liquidityKas, 0)} KAS`} />
                <Cell label="Holders" value={String(t.holders)} />
              </button>
            ))}
          </div>
        )
      ) : creators.length === 0 ? <Box>No creators yet.</Box> : (
        <div style={{ background: C.panel, border: `1px solid ${C.line}`,
          borderRadius: 14, overflow: "hidden" }}>
          {creators.map((c, i) => (
            <button key={c.wallet} onClick={() => onOpenCreator?.(c.wallet)} style={rowStyle(i)}>
              <Rank n={i + 1} />
              <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                <WalletLabel wallet={c.wallet} profiles={profiles} size={13} link={false} />
              </span>
              <Cell label="Launched" value={`${c.tokensLaunched}`}
                    sub={`${c.tokensGraduated} graduated`} />
              <Cell label="Volume" value={`${fmtKas(c.volumeKas, 0)} KAS`} />
              <Cell label="Fees earned" value={`${fmtKas(c.feesEarnedKas, 2)} KAS`} accent />
            </button>
          ))}
        </div>
      )}

      <p style={{ fontSize: 12.5, color: C.ashDim, marginTop: 14,
        lineHeight: 1.55, maxWidth: "76ch" }}>
        Creator fees count pool trades only: a purchase on a bonding curve pays its fee
        into the curve rather than to the creator. Figures come from trades this server
        recorded.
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
  return (
    <span style={{ minWidth: 24, fontSize: 13, fontFamily: MONO,
      color: n <= 3 ? C.amber : C.ashDim }}>{n}</span>
  );
}

function Stat({ label, value, sub, accent }) {
  return (
    <div style={{ background: C.panel, border: `1px solid ${C.line}`,
      borderRadius: 14, padding: "15px 17px" }}>
      <div style={{ fontSize: 11, color: C.ash, letterSpacing: "0.04em",
        textTransform: "uppercase", marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 19, fontWeight: 700, fontFamily: MONO,
        color: accent ? C.jade : C.bone, letterSpacing: "-0.02em" }}>{value}</div>
      {sub && <div style={{ fontSize: 11.5, color: C.ashDim, marginTop: 3 }}>{sub}</div>}
    </div>
  );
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
