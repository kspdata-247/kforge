import React, { useEffect, useState, useCallback } from "react";
import { C, MONO, fmtKas, fmtUsd } from "../ui";
import { refLink } from "../referral";

const API = import.meta.env.VITE_API_BASE || (import.meta.env.VITE_NETWORK === "mainnet" ? "https://api.kforge.xyz" : "https://api-test.kforge.xyz");

/**
 * What this wallet has brought in as an approved promoter.
 *
 * The promoter's own view: their figures and the rate they were promised. Not who else
 * promotes the same token, and not what those people are paid — that is the creator's
 * arrangement, and publishing it would make creators reluctant to run a programme at all.
 *
 * Nothing is paid automatically. The creator settles directly, which is why this shows
 * what is owed rather than a balance.
 */
export default function PromotingSection({ wallet, kasUsd = 0, onOpenToken }) {
  const [data, setData] = useState(null);
  const [copied, setCopied] = useState("");

  const load = useCallback(() => {
    if (!wallet) return;
    fetch(`${API}/v6/promoting/${encodeURIComponent(wallet)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setData(d))
      .catch(() => {});
  }, [wallet]);

  useEffect(() => { load(); }, [load]);

  const rows = data?.tokens || [];
  if (rows.length === 0) return null;

  const copy = (id) => {
    navigator.clipboard?.writeText(refLink(id, wallet)).then(
      () => { setCopied(id); setTimeout(() => setCopied(""), 2000); },
      () => {}
    );
  };

  return (
    <>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between",
        gap: 12, flexWrap: "wrap" }}>
        <SectionTitle>Tokens you promote</SectionTitle>
        <span style={{ fontSize: 13, color: C.ash, marginBottom: 12 }}>
          {fmtKas(data.totalOwedKas, 2)} KAS owed to you
        </span>
      </div>

      <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14,
        overflow: "hidden", marginBottom: 20 }}>
        {rows.map((r, i) => (
          <div key={r.rungCovId} style={{ display: "flex", alignItems: "center", gap: 12,
            padding: "12px 14px", flexWrap: "wrap",
            borderTop: i === 0 ? "none" : `1px solid ${C.line}` }}>
            <button onClick={() => onOpenToken?.(r.rungCovId)} style={{
              background: "none", border: "none", padding: 0, cursor: "pointer",
              textAlign: "left", minWidth: 130,
            }}>
              <span style={{ display: "block", fontSize: 14, fontWeight: 700,
                color: C.bone, fontFamily: MONO }}>{r.name}</span>
              <span style={{ fontSize: 12, color: C.ash, fontFamily: MONO }}>${r.ticker}</span>
            </button>

            <span style={{ flex: 1 }} />

            <Cell label="You brought" value={`${fmtKas(r.volumeKas, 0)} KAS`}
                  sub={`${r.trades} trade${r.trades === 1 ? "" : "s"}`} />
            <Cell label="Your rate" value={`${r.ratePct}%`} />
            <Cell label="Earned" value={`${fmtKas(r.earnedKas, 2)} KAS`} />
            <Cell label="Owed now" value={`${fmtKas(r.owedKas, 2)} KAS`} accent />

            <button onClick={() => copy(r.rungCovId)} style={{
              background: "none", border: `1px solid ${C.line}`, borderRadius: 8,
              padding: "6px 12px", fontSize: 12, cursor: "pointer", fontFamily: "inherit",
              color: copied === r.rungCovId ? C.jade : C.bone,
            }}>{copied === r.rungCovId ? "Copied" : "Copy link"}</button>
          </div>
        ))}
      </div>

      <p style={{ fontSize: 12.5, color: C.ashDim, margin: "-12px 0 22px", lineHeight: 1.55,
        maxWidth: "76ch" }}>
        Your rate is a share of the creator's own fee income from trades you brought in.
        The creator pays you directly — KForge records what each link brought and nothing
        more. It does not hold or pay anything.
      </p>
    </>
  );
}

const SectionTitle = ({ children }) => (
  <h2 style={{ fontSize: 15, fontWeight: 700, color: C.bone,
    margin: "0 0 12px", letterSpacing: "-0.01em" }}>{children}</h2>
);

function Cell({ label, value, sub, accent }) {
  return (
    <span style={{ minWidth: 100, textAlign: "right" }}>
      <span style={{ display: "block", fontSize: 10.5, color: C.ashDim }}>{label}</span>
      <span style={{ fontSize: 13, fontFamily: MONO, color: accent ? C.amber : C.bone }}>
        {value}
      </span>
      {sub && <span style={{ display: "block", fontSize: 10.5, color: C.ashDim }}>{sub}</span>}
    </span>
  );
}
