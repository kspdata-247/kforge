import React, { useState, useEffect, useCallback } from "react";
import {
  C, MONO, fmtTokens, fmtKas, fmtUsd, fmtPricePerToken, shortHash, timeAgo, EXPLORER_TX,
} from "../ui";
import { API_BASE } from "../api";
import { TokenAvatar, Spinner, PhasePill } from "./Bits";
import ProfileEditor from "./ProfileEditor";
import PromotingSection from "./PromotingSection";

/* ============================================================================
   KCC20 balances live in covenant UTXOs whose amount is baked into the P2SH
   address. No wallet can enumerate or display them, so this page is the only
   view a holder has of what they own — which is why every figure here is
   checked against chain rather than taken from the ledger alone.
============================================================================ */

export default function Portfolio({ wallet, kasUsd = 0, onConnect, onOpenToken, tokens = [], onOpenCreator }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [histPage, setHistPage] = useState(0);

  const load = useCallback(() => {
    if (!wallet) return;
    setLoading(true);
    fetch(`${API_BASE}/portfolio/${wallet}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`portfolio ${r.status}`))))
      .then((d) => { setData(d); setErr(""); })
      .catch((e) => setErr(String(e.message || e)))
      .finally(() => setLoading(false));
  }, [wallet]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!wallet) return;
    // the most expensive endpoint we poll: it can trigger chain lookups, so only
    // while visible, and once on return
    const tick = () => { if (!document.hidden) load(); };
    document.addEventListener("visibilitychange", tick);
    const iv = setInterval(tick, 45000);
    return () => { clearInterval(iv); document.removeEventListener("visibilitychange", tick); };
  }, [wallet, load]);

  if (!wallet) {
    return (
      <Shell>
        <div style={{ padding: 60, textAlign: "center" }}>
          <div style={{ fontSize: 15, color: C.ash, marginBottom: 18 }}>
            Connect a wallet to see your positions.
          </div>
          <button onClick={onConnect} style={{
            padding: "11px 22px", borderRadius: 10, border: "none", cursor: "pointer",
            fontSize: 14.5, fontWeight: 700, color: C.base,
            background: `linear-gradient(180deg,${C.jadeLight},${C.jadeDeep})`,
          }}>Connect wallet</button>
        </div>
      </Shell>
    );
  }

  const positions = (data?.positions || []).filter((p) => p.balance > 0);
  const totalValue = data?.totalValueKas || 0;
  const totalCost = data?.totalCostKas || 0;
  const totalPnl = data?.totalPnlKas || 0;
  const pnlUp = totalPnl >= 0;
  const creatorFees = data?.creatorFeesKas || 0;
  const created = data?.createdTokens || [];

  return (
    <Shell>
      <ProfileEditor wallet={wallet} />

      {/* headline */}
      <div style={{
        display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 14, marginBottom: 20,
      }}>
        <Big label="Portfolio value" value={`${fmtKas(totalValue, 2)} KAS`}
             sub={fmtUsd(totalValue, kasUsd)} accent />
        <Big label="Cost basis" value={`${fmtKas(totalCost, 2)} KAS`} sub={fmtUsd(totalCost, kasUsd)} />
        <Big label="Unrealised P&L"
             value={`${pnlUp ? "+" : ""}${fmtKas(totalPnl, 2)} KAS`}
             sub={fmtUsd(Math.abs(totalPnl), kasUsd)}
             color={totalPnl === 0 ? C.bone : pnlUp ? C.jade : C.red} />
        <Big label="Positions" value={String(positions.length)}
             sub={data ? `${data.trades?.length || 0} trades` : ""} />
        {created.length > 0 && (
          <Big label="Creator fees" value={`${fmtKas(creatorFees, 2)} KAS`}
               sub={fmtUsd(creatorFees, kasUsd)} color={C.amber} />
        )}
      </div>
      <PromotingSection wallet={wallet} kasUsd={kasUsd}
        onOpenToken={(id) => onOpenToken?.({ rungCovId: id })} />

      {created.length > 0 && (
        <>
          <div style={{ display: "flex", alignItems: "baseline",
            justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <SectionTitle>Tokens you created</SectionTitle>
            <button onClick={() => onOpenCreator?.(wallet)} style={{
              background: "none", border: "none", padding: 0, cursor: "pointer",
              color: C.jade, fontSize: 13, marginBottom: 12,
            }}>View your public creator page</button>
          </div>
          <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14,
            padding: 8, marginBottom: 20 }}>
            {created.map((c) => (
              <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 12,
                padding: "9px 10px", borderRadius: 8 }}>
                <span style={{ fontSize: 14, color: C.bone, fontWeight: 600, minWidth: 120 }}>
                  {c.name} <span style={{ color: C.ash, fontWeight: 400 }}>${c.ticker}</span>
                </span>
                <span style={{ fontSize: 12.5, color: C.ash, fontFamily: MONO, flex: 1 }}>
                  {fmtKas(c.volumeKas, 0)} KAS traded
                </span>
                <span style={{ fontSize: 13.5, color: C.amber, fontFamily: MONO }}>
                  {fmtKas(c.feesEarnedKas, 2)} KAS
                </span>
              </div>
            ))}
          </div>
          <p style={{ fontSize: 12.5, color: C.ashDim, margin: "-12px 0 22px", lineHeight: 1.5 }}>
            Calculated from trades recorded by this server: half the 1% fee on each one.
            Your wallet is an ordinary address, so this figure cannot be read back off
            the chain and is an accounting of what the covenants paid you.
          </p>
        </>
      )}

      {err && (
        <div style={{ background: C.redDim, border: `1px solid ${C.red}`, borderRadius: 11,
          padding: "11px 14px", color: C.red, fontSize: 13.5, marginBottom: 16 }}>{err}</div>
      )}




      {/* positions */}
      <SectionTitle>Positions</SectionTitle>
      {loading && !data ? (
        <Empty><Spinner /> <span style={{ marginLeft: 8 }}>Checking your holdings on chain…</span></Empty>
      ) : positions.length === 0 ? (
        <Empty>No positions yet. Buy a token and it will appear here.</Empty>
      ) : (
        <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14, overflow: "hidden" }}>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 820 }}>
              <thead>
                <tr style={{ borderBottom: `1px solid ${C.line}` }}>
                  <Th left pad>Token</Th>
                  <Th>Balance</Th>
                  <Th>Price</Th>
                  <Th>Value</Th>
                  <Th>Cost</Th>
                  <Th>P&L</Th>
                  <Th pad>Ledger</Th>
                </tr>
              </thead>
              <tbody>
                {positions.map((p, i) => {
                  const t = tokens.find((x) => x.rungCovId === p.rungCovId);
                  const up = p.pnlKas >= 0;
                  return (
                    <tr key={p.rungCovId}
                      onClick={() => t && onOpenToken(t)}
                      style={{ cursor: t ? "pointer" : "default",
                        borderBottom: i === positions.length - 1 ? "none" : `1px solid ${C.line}` }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = C.panel2)}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
                      <Td left pad>
                        <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
                          <TokenAvatar t={{ image: p.image, name: p.name, ticker: p.ticker }} size={34} />
                          <div>
                            <div style={{ fontSize: 14, fontWeight: 700, color: C.bone, fontFamily: "inherit" }}>{p.name}</div>
                            <div style={{ fontSize: 11.5, color: C.ash }}>${p.ticker}</div>
                          </div>
                          {p.phase === "Graduated" && <PhasePill phase="Graduated" sold={1} curveSupply={1} />}
                        </div>
                      </Td>
                      <Td>{fmtTokens(p.balance)}</Td>
                      <Td>
                        <Stack a={fmtPricePerToken(p.price)} b={fmtUsd(p.price, kasUsd)} />
                      </Td>
                      <Td>
                        <Stack a={`${fmtKas(p.valueKas, 2)}`} b={fmtUsd(p.valueKas, kasUsd)} />
                      </Td>
                      <Td dim>{fmtKas(p.costKas, 2)}</Td>
                      <Td color={p.pnlKas === 0 ? C.ash : up ? C.jade : C.red}>
                        {up ? "+" : ""}{fmtKas(p.pnlKas, 2)}
                      </Td>
                      <Td pad dim>
                        {p.ledgerBalance != null && p.ledgerBalance !== p.balance
                          ? `ledger ${fmtTokens(p.ledgerBalance)}`
                          : ""}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* liquidity warnings */}
      {positions.some((p) => p.exceedsLiquidity) && (
        <div style={{ fontSize: 12, color: C.ashDim, marginTop: 10, lineHeight: 1.5 }}>
          Positions marked in the table larger than their pool's token reserve cannot be
          sold in full at the quoted price. The pool would run dry first.
        </div>
      )}

      {/* history */}
      <SectionTitle style={{ marginTop: 28 }}>Trade history</SectionTitle>
      {!data?.trades?.length ? (
        <Empty>No trades yet.</Empty>
      ) : (
        <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14, padding: 8 }}>
          {data.trades.slice(histPage * 10, histPage * 10 + 10).map((tr, i) => {
            const buy = String(tr.side).toLowerCase() === "buy";
            const tok = tokens.find((x) => x.id === tr.token);
            return (
              <a key={tr.txid + i} href={EXPLORER_TX + tr.txid} target="_blank" rel="noreferrer"
                style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 10px",
                  borderRadius: 8, textDecoration: "none" }}
                onMouseEnter={(e) => (e.currentTarget.style.background = C.panel2)}
                onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
                <span style={{ fontSize: 11, fontWeight: 700, width: 36, color: buy ? C.jade : "#D4736E" }}>
                  {buy ? "BUY" : "SELL"}
                </span>
                <span style={{ fontSize: 11, color: C.ashDim, width: 42 }}>{tr.phase}</span>
                <span style={{ flex: 1, fontSize: 12.5, fontFamily: MONO, color: C.bone }}>
                  {fmtTokens(tr.tokenAmount)} {tok ? tok.ticker : tr.token}
                </span>
                <span style={{ fontSize: 12.5, fontFamily: MONO, color: C.ash }}>{fmtKas(tr.kas, 2)} KAS</span>
                <span style={{ fontSize: 11, color: C.ashDim, width: 36, textAlign: "right" }}>
                  {timeAgo((tr.ts || 0) * 1000)}
                </span>
              </a>
            );
          })}
          {data.trades.length > 10 && (
            <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 14, padding: "10px 0 4px" }}>
              <button onClick={() => setHistPage((p) => Math.max(0, p - 1))} disabled={histPage === 0}
                style={{ background: "none", border: `1px solid ${C.line}`, borderRadius: 7, padding: "5px 12px",
                  color: histPage === 0 ? C.ashDim : C.bone, fontSize: 12.5,
                  cursor: histPage === 0 ? "default" : "pointer" }}>Previous</button>
              <span style={{ fontSize: 12.5, color: C.ash, fontFamily: MONO }}>
                {histPage + 1} of {Math.ceil(data.trades.length / 10)}
              </span>
              <button onClick={() => setHistPage((p) => Math.min(Math.ceil(data.trades.length / 10) - 1, p + 1))}
                disabled={histPage >= Math.ceil(data.trades.length / 10) - 1}
                style={{ background: "none", border: `1px solid ${C.line}`, borderRadius: 7, padding: "5px 12px",
                  color: histPage >= Math.ceil(data.trades.length / 10) - 1 ? C.ashDim : C.bone, fontSize: 12.5,
                  cursor: histPage >= Math.ceil(data.trades.length / 10) - 1 ? "default" : "pointer" }}>Next</button>
            </div>
          )}
        </div>
      )}

      <p style={{ fontSize: 11.5, color: C.ashDim, lineHeight: 1.6, marginTop: 22 }}>
        KForge tokens are KCC20 covenant UTXOs rather than KRC20. The balance is part of the
        address itself, so wallets cannot list them. Every figure above is derived from
        trades this server executed and then confirmed against the chain.
      </p>
    </Shell>
  );
}

/* ------------------------------- bits ---------------------------------- */
function Shell({ children }) {
  return <div style={{ maxWidth: 1180, margin: "0 auto", padding: "0 24px 80px" }}>{children}</div>;
}
function SectionTitle({ children, style }) {
  return (
    <h2 style={{ fontSize: 16, fontWeight: 700, color: C.bone, margin: "0 0 12px", ...style }}>
      {children}
    </h2>
  );
}
function Big({ label, value, sub, accent, color }) {
  return (
    <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14, padding: "16px 18px" }}>
      <div style={{ fontSize: 11, color: C.ash, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 7 }}>
        {label}
      </div>
      <div style={{ fontSize: 22, fontWeight: 800, fontFamily: MONO, letterSpacing: "-0.02em",
        color: color || (accent ? C.jade : C.bone) }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: C.ashDim, marginTop: 3 }}>&asymp; {sub}</div>}
    </div>
  );
}
function Empty({ children }) {
  return (
    <div style={{ padding: 40, textAlign: "center", color: C.ash, fontSize: 13.5,
      background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14 }}>{children}</div>
  );
}
function Th({ children, left, pad }) {
  return (
    <th style={{ fontSize: 11, color: C.ash, textTransform: "uppercase", letterSpacing: "0.06em",
      fontWeight: 600, padding: `0 14px 10px ${pad && left ? 18 : 14}px`,
      textAlign: left ? "left" : "right", whiteSpace: "nowrap",
      paddingRight: pad && !left ? 18 : 14 }}>{children}</th>
  );
}
function Td({ children, left, pad, dim, color }) {
  return (
    <td style={{ padding: `13px 14px 13px ${pad && left ? 18 : 14}px`,
      paddingRight: pad && !left ? 18 : 14,
      textAlign: left ? "left" : "right", fontFamily: MONO, fontSize: 13,
      color: color || (dim ? C.ash : C.bone), whiteSpace: "nowrap" }}>{children}</td>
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
