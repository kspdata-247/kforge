import React, { useEffect, useState, useCallback } from "react";
import { C, MONO, fmtKas, fmtUsd, fmtTokens, toTokens, shortHash } from "../ui";
import { PhasePill, TokenAvatar } from "./Bits";
import { useProfiles } from "../profiles";
import { PUBLIC_ORIGIN } from "../referral";

const API = import.meta.env.VITE_API_BASE || (import.meta.env.VITE_NETWORK === "mainnet" ? "https://api.kforge.xyz" : "https://api-test.kforge.xyz");

const SectionTitle = ({ children }) => (
  <h2 style={{ fontSize: 15, fontWeight: 700, color: C.bone,
    margin: "0 0 12px", letterSpacing: "-0.01em" }}>{children}</h2>
);
const Empty = ({ children }) => (
  <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14,
    padding: "34px 20px", textAlign: "center", color: C.ash, fontSize: 14 }}>{children}</div>
);

/**
 * Public view of everything a wallet has launched.
 *
 * The point of this page is that a creator can share it: it is the evidence that
 * launching on KForge pays, and it lets a buyer see what else the person behind a
 * token has put out. Nothing here is private — it is all derivable from chain
 * activity — so no wallet connection is needed to view it.
 */
export default function CreatorPage({ wallet, kasUsd = 0, onOpenToken, onBack }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  const profiles = useProfiles([wallet]);
  const me = profiles[wallet];

  const load = useCallback(() => {
    if (!wallet) return;
    setLoading(true);
    const j = (path) => fetch(`${API}${path}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))));
    Promise.all([j("/v6/tokens"), j("/v6/analytics").catch(() => null)])
      .then(([list, a]) => {
        const stats = Object.fromEntries(((a && a.tokens) || []).map((t) => [t.token, t]));
        const tokens = (list || []).filter((v) => v.creatorAddress === wallet).map((v) => {
          const st = stats[v.rungCovId] || {};
          return {
            id: v.rungCovId, rungCovId: v.rungCovId, name: v.name, ticker: v.ticker, image: v.image,
            phase: v.pool ? "Graduated" : (v.sold >= v.curveSupply ? "Terminal" : "OnCurve"),
            sold: v.sold, curveSupply: v.curveSupply, holders: v.holders || 0,
            volumeKas: st.volume || v.volume || 0, feesEarnedKas: Math.floor((st.fees || 0) * 0.4),
          };
        });
        setData({
          tokens,
          tokensLaunched: tokens.length,
          tokensGraduated: tokens.filter((t) => t.phase === "Graduated").length,
          totalVolumeKas: tokens.reduce((x, t) => x + t.volumeKas, 0),
          totalFeesKas: tokens.reduce((x, t) => x + t.feesEarnedKas, 0),
        });
        setErr("");
      })
      .catch((e) => setErr(String(e.message || e)))
      .finally(() => setLoading(false));
  }, [wallet]);

  useEffect(() => { load(); }, [load]);

  const share = () => {
    const url = `${PUBLIC_ORIGIN}/#/creator/${encodeURIComponent(wallet)}`;
    navigator.clipboard?.writeText(url).then(
      () => { setCopied(true); setTimeout(() => setCopied(false), 2000); },
      () => {}
    );
  };

  const tokens = data?.tokens || [];

  return (
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "0 24px 80px" }}>
      <button onClick={onBack} style={{
        background: "none", border: "none", color: C.ash, cursor: "pointer",
        fontSize: 13.5, padding: "18px 0", display: "block",
      }}>Back</button>

      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between",
        gap: 16, flexWrap: "wrap", marginBottom: 22 }}>
        <div>
          <h1 style={{ fontSize: 30, fontWeight: 800, letterSpacing: "-0.03em",
            color: C.bone, margin: "0 0 6px", display: "flex", alignItems: "center", gap: 12 }}>
            {me?.avatar && (
              <img src={`${API}/img/${me.avatar}`} alt="" width={38} height={38}
                style={{ borderRadius: 10, objectFit: "cover" }} />
            )}
            {me?.handle ? `@${me.handle}` : "Creator"}
          </h1>
          <span style={{ fontSize: 12.5, color: C.ash, fontFamily: MONO,
            wordBreak: "break-all", display: "block", maxWidth: "62ch" }}>{wallet}</span>
        </div>
        <button onClick={share} style={{
          background: "none", border: `1px solid ${C.line}`, borderRadius: 9,
          padding: "9px 16px", color: copied ? C.jade : C.ash, fontSize: 13,
          cursor: "pointer", fontFamily: MONO,
        }}>{copied ? "Link copied" : "Copy link"}</button>
      </div>

      {err && (
        <div style={{ background: C.redDim, border: `1px solid ${C.red}`, borderRadius: 11,
          padding: "11px 14px", color: C.red, fontSize: 13.5, marginBottom: 16 }}>{err}</div>
      )}

      {loading && !data ? (
        <Empty>Loading…</Empty>
      ) : tokens.length === 0 ? (
        <Empty>This wallet has not launched a token yet.</Empty>
      ) : (
        <>
          <div style={{ display: "grid", gap: 14, marginBottom: 24,
            gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))" }}>
            <Stat label="Tokens launched" value={String(data.tokensLaunched)}
                  sub={`${data.tokensGraduated} graduated`} />
            <Stat label="Volume traded" value={`${fmtKas(data.totalVolumeKas, 0)} KAS`}
                  sub={fmtUsd(data.totalVolumeKas, kasUsd)} />
            <Stat label="Fees earned" value={`${fmtKas(data.totalFeesKas, 2)} KAS`}
                  sub={fmtUsd(data.totalFeesKas, kasUsd)} accent />
          </div>

          <SectionTitle>Tokens</SectionTitle>
          <div style={{ background: C.panel, border: `1px solid ${C.line}`,
            borderRadius: 14, overflow: "hidden" }}>
            {tokens.map((t, i) => (
              <button key={t.id} onClick={() => onOpenToken?.(t.rungCovId)} style={{
                width: "100%", display: "flex", alignItems: "center", gap: 14,
                padding: "14px 16px", background: "none", cursor: "pointer",
                border: "none", borderTop: i === 0 ? "none" : `1px solid ${C.line}`,
                textAlign: "left",
              }}>
                <TokenAvatar t={t} size={38} />
                <span style={{ minWidth: 150 }}>
                  <span style={{ display: "block", fontSize: 14.5, fontWeight: 700,
                    color: C.bone, fontFamily: MONO }}>{t.name}</span>
                  <span style={{ fontSize: 12.5, color: C.ash, fontFamily: MONO }}>${t.ticker}</span>
                </span>
                <PhasePill phase={t.phase} sold={t.sold} curveSupply={t.curveSupply} />
                <span style={{ flex: 1 }} />
                <Cell label="Holders" value={String(t.holders)} />
                <Cell label="Volume" value={`${fmtKas(t.volumeKas, 0)} KAS`} />
                <Cell label="Fees earned" value={`${fmtKas(t.feesEarnedKas, 2)} KAS`} accent />
              </button>
            ))}
          </div>

          <p style={{ fontSize: 12.5, color: C.ashDim, marginTop: 14, lineHeight: 1.55,
            maxWidth: "76ch" }}>
            Read from the Kaspa network. Fees earned are 40% of every trading fee on these tokens,
            on the curve and in the pool: what has been paid to this fee wallet plus what is still
            building up.
          </p>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, sub, accent }) {
  return (
    <div style={{ background: C.panel, border: `1px solid ${C.line}`,
      borderRadius: 14, padding: "16px 18px" }}>
      <div style={{ fontSize: 11.5, color: C.ash, letterSpacing: "0.04em",
        textTransform: "uppercase", marginBottom: 7 }}>{label}</div>
      <div style={{ fontSize: 21, fontWeight: 700, fontFamily: MONO,
        color: accent ? C.amber : C.bone, letterSpacing: "-0.02em" }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: C.ashDim, marginTop: 3 }}>{sub}</div>}
    </div>
  );
}

function Cell({ label, value, accent }) {
  return (
    <span style={{ minWidth: 108, textAlign: "right" }}>
      <span style={{ display: "block", fontSize: 11, color: C.ashDim }}>{label}</span>
      <span style={{ fontSize: 13.5, fontFamily: MONO,
        color: accent ? C.amber : C.bone }}>{value}</span>
    </span>
  );
}
