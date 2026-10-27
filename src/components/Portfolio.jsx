import React, { useState, useEffect, useCallback, useRef } from "react";
import { C, MONO, fmtTokens, fmtKas, fmtUsd, fmtPricePerToken, spotPricePerToken } from "../ui";
import { API_BASE, getWalletHoldings, v6Post } from "../api";
import { TokenAvatar, Spinner, PhasePill } from "./Bits";
import ProfileEditor from "./ProfileEditor";
import PromotingSection from "./PromotingSection";

/* ============================================================================
   Your KForge tokens, read from the Kaspa network. Every KForge token is a KCC-20
   token held on your own key; a balance can sit in several UTXOs, and merging them
   lets one sale use all of it.
============================================================================ */

async function walletSign(txJson, indexes) {
  if (!window.kasware?.signPskt) throw new Error("Your wallet cannot sign this transaction. Kasware can.");
  const signed = await window.kasware.signPskt({ txJsonString: txJson, options: { signInputs: indexes.map((i) => ({ index: i, sighashType: 1 })) } });
  return typeof signed === "string" ? signed : JSON.stringify(signed);
}

export default function Portfolio({ wallet, kasUsd = 0, onConnect, onOpenToken, tokens = [], onOpenCreator }) {
  const [holdings, setHoldings] = useState(null);
  const [fees, setFees] = useState({});          // token id -> fees generated (sompi)
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [merging, setMerging] = useState("");    // token id being merged
  const [note, setNote] = useState("");
  const inFlight = useRef(false);

  const load = useCallback(() => {
    if (!wallet) return;
    setLoading(true);
    getWalletHoldings(wallet)
      .then((d) => { setHoldings(d.holdings || []); setErr(""); })
      .catch((e) => setErr(String(e.message || e)))
      .finally(() => setLoading(false));
    fetch(`${API_BASE}/v6/analytics`).then((r) => (r.ok ? r.json() : null))
      .then((a) => { if (a) setFees(Object.fromEntries((a.tokens || []).map((t) => [t.token, t.fees || 0]))); })
      .catch(() => {});
  }, [wallet]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!wallet) return;
    const tick = () => { if (!document.hidden) load(); };
    document.addEventListener("visibilitychange", tick);
    const iv = setInterval(tick, 30000);
    return () => { clearInterval(iv); document.removeEventListener("visibilitychange", tick); };
  }, [wallet, load]);

  async function merge(tokenId) {
    if (inFlight.current) return;
    inFlight.current = true; setMerging(tokenId); setNote("");
    try {
      const p = await v6Post("/v6/consolidate/prepare", { token: tokenId, owner: wallet });
      const signed = await walletSign(p.txJson, p.inputIndexes);
      const r = await v6Post("/v6/consolidate/submit", { id: p.id, signedTxJson: signed });
      setNote(`Merged ${r.merged} holdings into one.`);
      setTimeout(load, 4000); setTimeout(load, 12000);
    } catch (e) {
      const m = String(e?.message || e);
      setNote(/user rejected|denied|cancel/i.test(m) ? "You cancelled the wallet request." : `Merge failed: ${m}`);
    } finally { inFlight.current = false; setMerging(""); }
  }

  if (!wallet) {
    return (
      <Shell>
        <div style={{ padding: 60, textAlign: "center" }}>
          <div style={{ fontSize: 15, color: C.ash, marginBottom: 18 }}>Connect a wallet to see your positions.</div>
          <button onClick={onConnect} style={{
            padding: "11px 22px", borderRadius: 10, border: "none", cursor: "pointer",
            fontSize: 14.5, fontWeight: 700, color: C.base, background: `linear-gradient(180deg,${C.jadeLight},${C.jadeDeep})`,
          }}>Connect wallet</button>
        </div>
      </Shell>
    );
  }

  const positions = (holdings || []).filter((h) => h.amount > 0).map((h) => {
    const t = tokens.find((x) => x.rungCovId === h.rungCovId);
    const price = t ? spotPricePerToken(t) : 0;   // sompi per single token
    return { ...h, t, price, value: Math.floor(h.amount * price), pieces: (h.utxos || []).length };
  }).sort((a, b) => b.value - a.value);
  const totalValue = positions.reduce((s, p) => s + p.value, 0);
  const created = tokens.filter((t) => t.creatorWallet && t.creatorWallet === wallet);
  const creatorEarned = created.reduce((s, t) => s + Math.floor((fees[t.rungCovId] || 0) * 0.4), 0);

  return (
    <Shell>
      <ProfileEditor wallet={wallet} />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 14, marginBottom: 20 }}>
        <Big label="Portfolio value" value={`${fmtKas(totalValue, 2)} KAS`} sub={fmtUsd(totalValue, kasUsd)} accent />
        <Big label="Positions" value={String(positions.length)} sub={positions.some((p) => p.pieces > 1) ? "some can be merged" : ""} />
        {created.length > 0 && (
          <Big label="Creator fees earned" value={`${fmtKas(creatorEarned, 2)} KAS`} sub={fmtUsd(creatorEarned, kasUsd)} color={C.amber} />
        )}
      </div>
      <PromotingSection wallet={wallet} kasUsd={kasUsd} onOpenToken={(id) => onOpenToken?.({ rungCovId: id })} />

      {created.length > 0 && (
        <>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <SectionTitle>Tokens you created</SectionTitle>
            <button onClick={() => onOpenCreator?.(wallet)} style={{
              background: "none", border: "none", padding: 0, cursor: "pointer", color: C.jade, fontSize: 13, marginBottom: 12,
            }}>View your public creator page</button>
          </div>
          <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14, padding: 8, marginBottom: 20 }}>
            {created.map((c) => (
              <div key={c.rungCovId} onClick={() => onOpenToken?.(c)} style={{ display: "flex", alignItems: "center", gap: 12, padding: "9px 10px", borderRadius: 8, cursor: "pointer" }}>
                <TokenAvatar t={c} size={28} />
                <span style={{ fontSize: 14, color: C.bone, fontWeight: 600, minWidth: 120 }}>
                  {c.name} <span style={{ color: C.ash, fontWeight: 400 }}>${c.ticker}</span>
                </span>
                <span style={{ fontSize: 12.5, color: C.ash, fontFamily: MONO, flex: 1 }}>{fmtKas(fees[c.rungCovId] || 0, 2)} KAS in fees generated</span>
                <span style={{ fontSize: 13.5, color: C.amber, fontFamily: MONO }}>{fmtKas(Math.floor((fees[c.rungCovId] || 0) * 0.4), 2)} KAS</span>
              </div>
            ))}
          </div>
          <p style={{ fontSize: 12.5, color: C.ashDim, margin: "-12px 0 22px", lineHeight: 1.5 }}>
            Your 40% of every trading fee, on the curve and in the pool: what has been paid to your fee wallet plus what has
            built up and is paid out automatically once at least 10 KAS is owed.
          </p>
        </>
      )}

      {err && (
        <div style={{ background: C.redDim, border: `1px solid ${C.red}`, borderRadius: 11, padding: "11px 14px", color: C.red, fontSize: 13.5, marginBottom: 16 }}>{err}</div>
      )}
      {note && <div style={{ fontSize: 13, color: note.startsWith("Merged") ? C.jade : C.amber, marginBottom: 12 }}>{note}</div>}

      <SectionTitle>Positions</SectionTitle>
      {loading && !holdings ? (
        <Empty><Spinner /> <span style={{ marginLeft: 8 }}>Reading your holdings…</span></Empty>
      ) : positions.length === 0 ? (
        <Empty>No positions yet. Buy a token and it will appear here.</Empty>
      ) : (
        <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14, overflow: "hidden" }}>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 760 }}>
              <thead>
                <tr style={{ borderBottom: `1px solid ${C.line}` }}>
                  <Th left pad>Token</Th><Th>Balance</Th><Th>Price</Th><Th>Value</Th><Th pad>Holdings</Th>
                </tr>
              </thead>
              <tbody>
                {positions.map((p, i) => (
                  <tr key={p.rungCovId} onClick={() => p.t && onOpenToken(p.t)}
                    style={{ cursor: p.t ? "pointer" : "default", borderBottom: i === positions.length - 1 ? "none" : `1px solid ${C.line}` }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = C.panel2)}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
                    <Td left pad>
                      <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
                        <TokenAvatar t={p.t || { name: p.name, ticker: p.ticker }} size={34} />
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: C.bone, fontFamily: "inherit" }}>{p.name}</div>
                          <div style={{ fontSize: 11.5, color: C.ash }}>${p.ticker}</div>
                        </div>
                        {p.t?.phase === "Graduated" && <PhasePill phase="Graduated" sold={1} curveSupply={1} />}
                      </div>
                    </Td>
                    <Td>{fmtTokens(p.amount)}</Td>
                    <Td><Stack a={fmtPricePerToken(p.price)} b={fmtUsd(p.price, kasUsd)} /></Td>
                    <Td><Stack a={fmtKas(p.value, 2)} b={fmtUsd(p.value, kasUsd)} /></Td>
                    <Td pad dim>
                      {p.pieces > 1 ? (
                        <button onClick={(e) => { e.stopPropagation(); merge(p.rungCovId); }} disabled={!!merging} style={{
                          background: "none", border: `1px solid ${C.jadeDim}`, color: C.jade, borderRadius: 7, padding: "4px 10px",
                          fontSize: 12, cursor: merging ? "default" : "pointer", fontFamily: "inherit",
                        }}>{merging === p.rungCovId ? "Approve in wallet…" : `Merge ${p.pieces}`}</button>
                      ) : "1"}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p style={{ fontSize: 11.5, color: C.ashDim, lineHeight: 1.6, marginTop: 22 }}>
        KForge tokens are KCC-20 tokens held on your own key and read here from the Kaspa network. A balance can sit in
        several holdings; merging them lets a single sale use all of it.
      </p>
    </Shell>
  );
}

/* ------------------------------- bits ---------------------------------- */
function Shell({ children }) {
  return <div style={{ maxWidth: 1180, margin: "0 auto", padding: "0 24px 80px" }}>{children}</div>;
}
function SectionTitle({ children, style }) {
  return <h2 style={{ fontSize: 16, fontWeight: 700, color: C.bone, margin: "0 0 12px", ...style }}>{children}</h2>;
}
function Big({ label, value, sub, accent, color }) {
  return (
    <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14, padding: "16px 18px" }}>
      <div style={{ fontSize: 11, color: C.ash, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 7 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 800, fontFamily: MONO, letterSpacing: "-0.02em", color: color || (accent ? C.jade : C.bone) }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: C.ashDim, marginTop: 3 }}>{sub.startsWith("$") ? <>&asymp; {sub}</> : sub}</div>}
    </div>
  );
}
function Empty({ children }) {
  return <div style={{ padding: 40, textAlign: "center", color: C.ash, fontSize: 13.5, background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14 }}>{children}</div>;
}
function Th({ children, left, pad }) {
  return (
    <th style={{ fontSize: 11, color: C.ash, textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: 600,
      padding: `0 14px 10px ${pad && left ? 18 : 14}px`, textAlign: left ? "left" : "right", whiteSpace: "nowrap", paddingRight: pad && !left ? 18 : 14 }}>{children}</th>
  );
}
function Td({ children, left, pad, dim, color }) {
  return (
    <td style={{ padding: `13px 14px 13px ${pad && left ? 18 : 14}px`, paddingRight: pad && !left ? 18 : 14,
      textAlign: left ? "left" : "right", fontFamily: MONO, fontSize: 13, color: color || (dim ? C.ash : C.bone), whiteSpace: "nowrap" }}>{children}</td>
  );
}
function Stack({ a, b }) {
  return (
    <div style={{ lineHeight: 1.3 }}>
      <div>{a}</div>
      {b && <div style={{ fontSize: 11, color: C.ashDim }}>&asymp; {b}</div>}
    </div>
  );
}
