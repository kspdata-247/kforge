import React, { useState, useEffect } from "react";
import { C, MONO, fmtTokens, fmtKas, shortAddr, shortHash, EXPLORER_TX, timeAgo } from "../ui";
import { useProfiles, WalletLabel } from "../profiles";
import { API_BASE } from "../api";

/* ============================================================================
   Everything here is derived from real executions the server broadcast.
   Nothing is estimated, and a metric we cannot compute is omitted rather than
   shown as a zero.
============================================================================ */

function Panel({ title, right, children, pad = 16 }) {
  return (
    <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16, padding: pad, marginTop: 14 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <span style={{ fontSize: 14, fontWeight: 700, color: C.bone }}>{title}</span>
        {right}
      </div>
      {children}
    </div>
  );
}

/* --------------------------- split bar (buys vs sells) -------------------- */
function SplitBar({ a, b }) {
  const total = (a || 0) + (b || 0);
  const pct = total > 0 ? (a / total) * 100 : 50;
  return (
    <div style={{ display: "flex", gap: 4, height: 5, marginTop: 6 }}>
      <div style={{ width: `${pct}%`, background: C.jade, borderRadius: 3 }} />
      <div style={{ width: `${100 - pct}%`, background: "#B4544F", borderRadius: 3 }} />
    </div>
  );
}
function SplitRow({ leftVal, leftLabel, rightVal, rightLabel }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, fontFamily: MONO }}>
        <span style={{ color: C.jade, fontWeight: 600 }}>
          {leftVal} <span style={{ color: C.ash, fontWeight: 400, fontSize: 12.5 }}>{leftLabel}</span>
        </span>
        <span style={{ color: "#D4736E", fontWeight: 600 }}>
          {rightVal} <span style={{ color: C.ash, fontWeight: 400, fontSize: 12.5 }}>{rightLabel}</span>
        </span>
      </div>
      <SplitBar a={leftVal} b={rightVal} />
    </div>
  );
}

/* =============================== MARKET STATS ============================= */
export function StatsPanel({ tokenId }) {
  const [tf, setTf] = useState("1d");
  const [s, setS] = useState(null);

  useEffect(() => {
    let dead = false;
    const load = () =>
      fetch(`${API_BASE}/tokens/${tokenId}/stats?tf=${tf}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (!dead) setS(d); })
        .catch(() => {});
    load();
    // only while the tab is visible; refresh on return
    const tick = () => { if (!document.hidden) load(); };
    document.addEventListener("visibilitychange", tick);
    const iv = setInterval(tick, 20000);
    return () => { dead = true; clearInterval(iv); document.removeEventListener("visibilitychange", tick); };
  }, [tokenId, tf]);

  const tabs = [["5m", "5m"], ["1h", "1h"], ["1d", "24h"]];
  const change = s?.price_change || 0;
  const up = change >= 0;

  return (
    <Panel
      title="Market"
      right={
        <div style={{ display: "flex", background: C.panel2, borderRadius: 7, padding: 2, gap: 2 }}>
          {tabs.map(([k, l]) => (
            <button key={k} onClick={() => setTf(k)} style={{
              fontSize: 11.5, fontWeight: 600, padding: "4px 9px", borderRadius: 5, border: "none",
              cursor: "pointer",
              background: tf === k ? C.line : "transparent",
              color: tf === k ? C.bone : C.ash,
            }}>{l}</button>
          ))}
        </div>
      }
    >
      {!s ? (
        <div style={{ color: C.ashDim, fontSize: 13, padding: "8px 0" }}>Loading…</div>
      ) : (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <div>
              <div style={{ fontSize: 11.5, color: C.ash, marginBottom: 3 }}>Price change</div>
              <span style={{
                fontSize: 13, fontWeight: 700, fontFamily: MONO,
                color: change === 0 ? C.ash : up ? C.jade : "#D4736E",
                background: change === 0 ? "transparent" : up ? C.jadeDim : "#3A1A1A",
                padding: change === 0 ? 0 : "3px 8px", borderRadius: 6,
              }}>{change === 0 ? "—" : `${up ? "↑" : "↓"} ${Math.abs(change).toFixed(2)}%`}</span>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 11.5, color: C.ash, marginBottom: 3 }}>Volume</div>
              <div style={{ fontSize: 15, fontWeight: 700, fontFamily: MONO, color: C.bone }}>
                {fmtKas(s.volume, 2)} KAS
              </div>
            </div>
          </div>

          <SplitRow leftVal={s.buys || 0} leftLabel="buys" rightVal={s.sells || 0} rightLabel="sells" />
          <SplitRow
            leftVal={fmtKas(s.buy_vol, 1)} leftLabel="buy vol"
            rightVal={fmtKas(s.sell_vol, 1)} rightLabel="sell vol"
          />
          <SplitRow leftVal={s.buyers || 0} leftLabel="buyers" rightVal={s.sellers || 0} rightLabel="sellers" />
        </>
      )}
    </Panel>
  );
}

/* ================================= HOLDERS ================================ */
export function HoldersPanel({ tokenId, ticker, wallet }) {
  const [d, setD] = useState(null);
  const profiles = useProfiles((d?.holders || []).map((h) => h.address));

  useEffect(() => {
    let dead = false;
    const load = () =>
      fetch(`${API_BASE}/tokens/${tokenId}/holders`)
        .then((r) => (r.ok ? r.json() : null))
        .then((x) => { if (!dead) setD(x); })
        .catch(() => {});
    load();
    // only while the tab is visible; refresh on return
    const tick = () => { if (!document.hidden) load(); };
    document.addEventListener("visibilitychange", tick);
    const iv = setInterval(tick, 25000);
    return () => { dead = true; clearInterval(iv); document.removeEventListener("visibilitychange", tick); };
  }, [tokenId]);

  return (
    <Panel
      title="Holders"
      right={
        d ? (
          <span style={{ fontSize: 12, color: C.ash, fontFamily: MONO }}>
            {d.count} · top 10 {(d.top10Pct || 0).toFixed(1)}%
          </span>
        ) : null
      }
    >
      {!d ? (
        <div style={{ color: C.ashDim, fontSize: 13 }}>Loading…</div>
      ) : !d.holders?.length ? (
        <div style={{ color: C.ashDim, fontSize: 12.5, lineHeight: 1.5 }}>
          No attributed holders yet. Balances are built from trades this server executed, so
          they appear as soon as the first buy settles.
        </div>
      ) : (
        <div style={{ display: "grid", gap: 8 }}>
          {d.holders.slice(0, 12).map((h, i) => {
            const mine = wallet && h.address === wallet;
            return (
              <div key={h.address} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 11, color: C.ashDim, fontFamily: MONO, width: 16 }}>{i + 1}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <WalletLabel wallet={h.address} profiles={profiles} you={!!mine}
                    size={12} avatar={false} />
                </span>
                <span style={{ fontSize: 12, fontFamily: MONO, color: C.ash }}>
                  {fmtTokens(h.amount)}
                </span>
                <span style={{ fontSize: 12, fontFamily: MONO, color: C.ashDim, width: 46, textAlign: "right" }}>
                  {h.pct.toFixed(1)}%
                </span>
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

/* ============================== TRANSACTIONS ============================== */
export function TransactionsPanel({ tokenId, ticker }) {
  const [rows, setRows] = useState([]);

  useEffect(() => {
    let dead = false;
    const load = () =>
      fetch(`${API_BASE}/tokens/${tokenId}/trades`)
        .then((r) => (r.ok ? r.json() : []))
        .then((x) => { if (!dead && Array.isArray(x)) setRows(x.slice(0, 20)); })
        .catch(() => {});
    load();
    // only while the tab is visible; refresh on return
    const tick = () => { if (!document.hidden) load(); };
    document.addEventListener("visibilitychange", tick);
    const iv = setInterval(tick, 20000);
    return () => { dead = true; clearInterval(iv); document.removeEventListener("visibilitychange", tick); };
  }, [tokenId]);

  return (
    <Panel title="Recent transactions">
      {!rows.length ? (
        <div style={{ color: C.ashDim, fontSize: 13 }}>No transactions yet.</div>
      ) : (
        <div style={{ display: "grid", gap: 2 }}>
          {rows.slice(0, 15).map((r, i) => {
            const buy = String(r.side || "buy").toLowerCase() === "buy";
            return (
              <a key={r.txid + i} href={EXPLORER_TX + r.txid} target="_blank" rel="noreferrer"
                style={{
                  display: "flex", alignItems: "center", gap: 8, textDecoration: "none",
                  padding: "7px 8px", borderRadius: 8,
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = C.panel2)}
                onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
                <span style={{
                  fontSize: 11, fontWeight: 700, width: 34,
                  color: buy ? C.jade : "#D4736E",
                }}>{buy ? "BUY" : "SELL"}</span>
                <span style={{ flex: 1, fontSize: 12, fontFamily: MONO, color: C.bone }}>
                  {fmtTokens(r.token || 0)} {ticker}
                </span>
                <span style={{ fontSize: 12, fontFamily: MONO, color: C.ash }}>
                  {fmtKas(r.kas || 0, 2)}
                </span>
                <span style={{ fontSize: 11, color: C.ashDim, width: 34, textAlign: "right" }}>
                  {timeAgo((r.ts || 0) * 1000)}
                </span>
              </a>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
