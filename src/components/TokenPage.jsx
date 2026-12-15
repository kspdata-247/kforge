import ImportedPanel from "./ImportedPanel.jsx";
import React, { useState, useEffect } from "react";
import {
  C, MONO, fmtTokens, fmtKas, fmtFull, fmtPricePerToken, spotPricePerToken,
  marketCap, progress, toTokens, shortHash, EXPLORER_TX, EXPLORER_ADDR, TOTAL_SUPPLY, fmtUsd,
} from "../ui";
import { TokenAvatar, Stat, CopyButton, PhasePill, ProgressBar, Row, Change } from "./Bits";
import TradePanel from "./TradePanel";
import CompetitionPanel from "./CompetitionPanel";
import ReferralPanel from "./ReferralPanel";
import Comments from "./Comments";
import { StatsPanel, HoldersPanel, TransactionsPanel } from "./SidePanels";
import { getTrades } from "../api";
import CompetitionBanner from "./CompetitionBanner";
import Chart from "../Chart.jsx";

export default function TokenPage({ t, kasUsd = 0, wallet, onConnect, onBack, onRefresh, onOpenCreator }) {
  const [tab, setTab] = useState("stats");
  const [trades, setTrades] = useState([]);
  const [tradePage, setTradePage] = useState(0);
  // Bumped when a trade completes so the page refreshes at once instead of waiting
  // out its own 15s poll.
  const [nonce, setNonce] = useState(0);
  const graduated = t.phase === "Graduated";
  const p = progress(t);

  useEffect(() => {
    let dead = false;
    const load = () =>
      getTrades(t.rungCovId)
        .then((r) => { if (!dead && Array.isArray(r)) setTrades(r); })
        .catch(() => {});
    load();
    const iv = setInterval(load, 15000);
    return () => { dead = true; clearInterval(iv); };
  }, [t.rungCovId, nonce]);

  return (
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "0 24px 80px" }}>
      <button onClick={onBack} style={{
        background: "none", border: "none", color: C.ash, cursor: "pointer",
        fontSize: 13.5, padding: "0 0 18px", display: "flex", alignItems: "center", gap: 6,
      }}>← Explore</button>

      {/* ---------------------------- header strip ---------------------------- */}
      <div style={{
        background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16,
        padding: 20, marginBottom: 16, display: "flex", gap: 18, alignItems: "center", flexWrap: "wrap",
      }}>
        <TokenAvatar t={t} size={68} />
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4, flexWrap: "wrap" }}>
            <h1 style={{ fontSize: 24, fontWeight: 800, color: C.bone, margin: 0, letterSpacing: "-0.02em" }}>
              {t.name}
            </h1>
            <span style={{ fontSize: 15, color: C.ash, fontFamily: MONO }}>${t.ticker}</span>
            <PhasePill phase={t.phase} sold={t.sold} curveSupply={t.curveSupply} />
            {t.initialBuy && (
              <a href={EXPLORER_TX + t.initialBuy.txid} target="_blank" rel="noreferrer" style={{
                fontSize: 11.5, color: C.amber, textDecoration: "none", border: `1px solid ${C.amber}`, padding: "3px 8px", borderRadius: 7,
              }}>Creator bought {Number(t.initialBuy.pctSupply).toFixed(1)}% of the supply at launch ↗</a>
            )}
          </div>
          {t.desc && (
            <p style={{ fontSize: 13.5, color: C.ash, margin: "0 0 10px", lineHeight: 1.5, maxWidth: 560 }}>
              {t.desc}
            </p>
          )}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <CopyButton text={t.rungCovId} label={`id ${shortHash(t.rungCovId)}`} />
            {t.launchTxid && (
              <a href={EXPLORER_TX + t.launchTxid} target="_blank" rel="noreferrer" style={{
                fontSize: 11.5, fontFamily: MONO, color: C.ash, textDecoration: "none",
                border: `1px solid ${C.line}`, padding: "4px 9px", borderRadius: 7,
              }}>launch tx ↗</a>
            )}
            {t.x && <SocialLink href={t.x} label="X" />}
            {t.tg && <SocialLink href={t.tg} label="Telegram" />}
            {t.web && <SocialLink href={t.web} label="Website" />}
            {t.creatorWallet && (
              <button onClick={() => onOpenCreator?.(t.creatorWallet)} style={{
                fontSize: 12, color: C.ash, background: "none", cursor: "pointer",
                border: `1px solid ${C.line}`, padding: "4px 9px", borderRadius: 7,
                fontFamily: "inherit",
              }}>by {shortHash(t.creatorWallet)}</button>
            )}
          </div>
        </div>
        <div style={{ textAlign: "right", minWidth: 150 }}>
          <div style={{ fontSize: 11, color: C.ash, textTransform: "uppercase", letterSpacing: "0.06em" }}>
            Market cap
          </div>
          <div style={{ fontSize: 26, fontWeight: 800, fontFamily: MONO, color: C.bone, letterSpacing: "-0.03em" }}>
            {fmtKas(marketCap(t), 0)}
          </div>
          <div style={{ fontSize: 12, color: C.ash }}>
            KAS · fully diluted
            {fmtUsd(marketCap(t), kasUsd) && (
              <span style={{ display: "block", color: C.ashDim, marginTop: 2 }}>
                &asymp; {fmtUsd(marketCap(t), kasUsd)}
              </span>
            )}
          </div>
        </div>
      </div>

      {t.imported && <ImportedPanel t={t} wallet={wallet} onDone={onRefresh} />}
      <CompetitionBanner t={t} />

      {/* ---------------------------- main grid ---------------------------- */}
      <div className="kf-detail-grid" style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: 16, alignItems: "start" }}>
        <div style={{ display: "grid", gap: 16, minWidth: 0 }}>
          {/* chart */}
          <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16, padding: 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 14 }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: C.bone }}>
                {graduated ? "Pool price" : "Bonding curve"}
              </span>
              <span style={{ fontSize: 13, fontFamily: MONO, color: C.jade }}>
                {fmtPricePerToken(spotPricePerToken(t))} KAS
                <span style={{ color: C.ashDim, fontSize: 11.5 }}> / {t.ticker}</span>
                <span style={{ marginLeft: 8, color: C.ashDim, fontSize: 11.5 }}>5m <Change v={t.change5m} /> · 1h <Change v={t.change1h} /> · 6h <Change v={t.change6h} /> · 24h <Change v={t.change24h} /></span>
                {fmtUsd(spotPricePerToken(t), kasUsd) && (
                  <span style={{ color: C.ashDim, fontSize: 11.5 }}> &asymp; {fmtUsd(spotPricePerToken(t), kasUsd)}</span>
                )}
              </span>
            </div>
            <Chart tokenId={t.id} token={t} />
          </div>

          {/* progress to graduation */}
          {!graduated && (
            <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16, padding: 18 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
                <span style={{ fontSize: 14, fontWeight: 700, color: C.bone }}>Progress to graduation</span>
                <span style={{ fontSize: 13, fontFamily: MONO, color: p >= 1 ? C.amber : C.jade }}>
                  {fmtFull(toTokens(t.sold))} / {fmtFull(toTokens(t.curveSupply))} {t.ticker}
                </span>
              </div>
              <ProgressBar value={p} height={9} />
              <p style={{ fontSize: 12.5, color: C.ash, lineHeight: 1.55, margin: "12px 0 0" }}>
                When all {fmtTokens(toTokens(t.curveSupply))} {t.ticker} sell, the{" "}
                {fmtKas(t.accumulated)} KAS raised so far casts automatically into an ownerless
                AMM pool alongside the reserved {fmtTokens(TOTAL_SUPPLY - toTokens(t.curveSupply))} {t.ticker}.
              </p>
            </div>
          )}

          {/* stats / trades tabs */}
          <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16, padding: 18 }}>
            <div style={{ display: "flex", gap: 4, marginBottom: 16 }}>
              {[["stats", "Stats"]].map(([k, l]) => (
                <button key={k} onClick={() => setTab(k)} style={{
                  fontSize: 13, fontWeight: 600, padding: "6px 14px", borderRadius: 8, border: "none",
                  cursor: "pointer",
                  background: tab === k ? C.line : "transparent",
                  color: tab === k ? C.bone : C.ash,
                }}>{l}</button>
              ))}
            </div>

            {tab === "stats" ? (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 12 }}>
                <Stat label="Price" value={fmtPricePerToken(spotPricePerToken(t))}
                      sub={fmtUsd(spotPricePerToken(t), kasUsd) ? `≈ ${fmtUsd(spotPricePerToken(t), kasUsd)} per ${t.ticker}` : `KAS per ${t.ticker}`} accent />
                <Stat label="Market cap" value={fmtKas(marketCap(t), 0)}
                      sub={fmtUsd(marketCap(t), kasUsd) ? `≈ ${fmtUsd(marketCap(t), kasUsd)}` : "KAS, fully diluted"} />
                <Stat label="KAS raised" value={fmtKas(t.accumulated, 0)} sub="held by the curve" />
                <Stat label="Sold" value={fmtTokens(toTokens(t.sold))} sub={`of ${fmtTokens(toTokens(t.curveSupply))} on curve`} />
                <Stat label="Total supply" value={fmtTokens(TOTAL_SUPPLY)} sub="fixed, mint authority dead" />
                {t.burned > 0 && <Stat label="Burned" value={fmtTokens(t.burned)} sub="1% of every buy" />}
                {graduated && <Stat label="Pool liquidity" value={`${fmtKas(t.poolKas, 0)} KAS`} sub={`+ ${fmtTokens(t.poolTok)} ${t.ticker}`} />}
                <Stat label="Trading fee" value="1%" sub="40% creator · 40% protocol · 10% buyback · 10% $KFORGE burn" />
              </div>
            ) : (
              <TradesTable trades={trades} ticker={t.ticker} />
            )}
          </div>

          {/* on-chain facts */}
          <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16, padding: 18 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: C.bone, marginBottom: 14 }}>On-chain</div>
            <div style={{ display: "grid", gap: 9 }}>
              <Row k="Curve" v={<CopyButton text={t.rungCovId} label={shortHash(t.rungCovId)} />} />
              {t.tokenCovId && <Row k="Token covenant" v={<CopyButton text={t.tokenCovId} label={shortHash(t.tokenCovId)} />} />}
              <Row k="Standard" v="KCC-20" />
              <Row k="Network" v={import.meta.env.VITE_NETWORK === "mainnet" ? "Kaspa mainnet" : "Kaspa testnet-10"} />
              {t.creatorWallet && (
                <Row k="Creator" v={
                  <a href={EXPLORER_ADDR + t.creatorWallet} target="_blank" rel="noreferrer"
                     style={{ color: C.jade, textDecoration: "none" }}>
                    {shortHash(t.creatorWallet)} ↗
                  </a>
                } />
              )}
            </div>
          </div>
          <HoldersPanel tokenId={t.id} ticker={t.ticker} wallet={wallet} />
          <TransactionsPanel tokenId={t.id} ticker={t.ticker} />
        </div>

        {/* right column: trading and the competition — the things you act on */}
        <div>
          <TradePanel t={t} wallet={wallet} onConnect={onConnect}
            onDone={() => { setNonce((n) => n + 1); onRefresh?.(); }} />
          <CompetitionPanel t={t} wallet={wallet} />
          <ReferralPanel t={t} wallet={wallet} />
          <StatsPanel tokenId={t.id} />
          <Comments t={t} wallet={wallet} onConnect={onConnect} />
        </div>
      </div>
    </div>
  );
}

function SocialLink({ href, label }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" style={{
      fontSize: 11.5, color: C.ash, textDecoration: "none",
      border: `1px solid ${C.line}`, padding: "4px 9px", borderRadius: 7,
    }}>{label} ↗</a>
  );
}

function TradesTable({ trades, ticker }) {
  if (!trades.length) {
    return <div style={{ padding: 28, textAlign: "center", color: C.ashDim, fontSize: 13 }}>No trades yet.</div>;
  }
  const th = { fontSize: 11, color: C.ash, textTransform: "uppercase", letterSpacing: "0.06em", padding: "0 10px 8px", textAlign: "right" };
  const td = { padding: "9px 10px", fontFamily: MONO, fontSize: 12.5, textAlign: "right", color: C.bone };
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ borderBottom: `1px solid ${C.line}` }}>
            <th style={{ ...th, textAlign: "left" }}>Side</th>
            <th style={th}>Amount</th>
            <th style={th}>KAS</th>
            <th style={th}>Time</th>
          </tr>
        </thead>
        <tbody>
          {trades.slice(tradePage * 10, tradePage * 10 + 10).map((r, i) => {
            const buy = (r.side || r.kind || "buy").toLowerCase().includes("buy");
            return (
              <tr key={i} style={{ borderBottom: `1px solid ${C.line}` }}>
                <td style={{ ...td, textAlign: "left", color: buy ? C.jade : C.amber, fontWeight: 600 }}>
                  {buy ? "Buy" : "Sell"}
                </td>
                <td style={td}>{fmtTokens(toTokens(r.qty || 0))} {ticker}</td>
                <td style={td}>{fmtKas(r.kas || r.cost || 0)}</td>
                <td style={{ ...td, color: C.ash }}>
                  {r.ts ? new Date(r.ts * 1000).toLocaleTimeString() : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {trades.length > 10 && (
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 14, padding: "12px 0" }}>
          <button onClick={() => setTradePage((p) => Math.max(0, p - 1))} disabled={tradePage === 0}
            style={{ background: "none", border: `1px solid ${C.line}`, borderRadius: 7, padding: "5px 12px",
              color: tradePage === 0 ? C.ashDim : C.bone, fontSize: 12.5,
              cursor: tradePage === 0 ? "default" : "pointer" }}>Previous</button>
          <span style={{ fontSize: 12.5, color: C.ash, fontFamily: MONO }}>
            {tradePage + 1} of {Math.ceil(trades.length / 10)}
          </span>
          <button onClick={() => setTradePage((p) => Math.min(Math.ceil(trades.length / 10) - 1, p + 1))}
            disabled={tradePage >= Math.ceil(trades.length / 10) - 1}
            style={{ background: "none", border: `1px solid ${C.line}`, borderRadius: 7, padding: "5px 12px",
              color: tradePage >= Math.ceil(trades.length / 10) - 1 ? C.ashDim : C.bone, fontSize: 12.5,
              cursor: tradePage >= Math.ceil(trades.length / 10) - 1 ? "default" : "pointer" }}>Next</button>
        </div>
      )}
    </div>
  );
}
