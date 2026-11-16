import React, { useState, useEffect } from "react";
import { C, MONO, fmtTokens, fmtKas, EXPLORER_TX, timeAgo } from "../ui";
import { useProfiles, WalletLabel } from "../profiles";
import { getTrades, getHolders } from "../api";

/* ============================================================================
   Everything here is read from the Kaspa network by the KForge indexer.
   Nothing is estimated, and a metric we cannot compute is omitted rather than
   shown as a zero.
============================================================================ */

export function Panel({ title, right, children, pad = 16 }) {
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

/* poll a loader while the tab is visible, and refresh on return */
function usePoll(load, deps, every) {
  useEffect(() => {
    let dead = false;
    const run = () => load((v) => { if (!dead) v(); });
    run();
    const tick = () => { if (!document.hidden) run(); };
    document.addEventListener("visibilitychange", tick);
    const iv = setInterval(tick, every);
    return () => { dead = true; clearInterval(iv); document.removeEventListener("visibilitychange", tick); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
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
function SplitRow({ leftVal, leftLabel, rightVal, rightLabel, a, b }) {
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
      <SplitBar a={a ?? leftVal} b={b ?? rightVal} />
    </div>
  );
}

/* =============================== MARKET STATS ============================= */
const WINDOW = { "5m": 300, "1h": 3600, "1d": 86400 };

export function StatsPanel({ tokenId }) {
  const [tf, setTf] = useState("1d");
  const [trades, setTrades] = useState(null);
  usePoll((set) => getTrades(tokenId).then((x) => set(() => setTrades(x || []))).catch(() => {}), [tokenId], 20000);

  const s = (() => {
    if (!trades) return null;
    const since = Math.floor(Date.now() / 1000) - WINDOW[tf];
    const win = trades.filter((t) => t.ts >= since);
    const buys = win.filter((t) => t.side === "buy"), sells = win.filter((t) => t.side === "sell");
    const sum = (a) => a.reduce((x, t) => x + (t.kas || 0), 0);
    const oldest = win[win.length - 1], newest = win[0];
    return {
      volume: sum(win), buys: buys.length, sells: sells.length, buyVol: sum(buys), sellVol: sum(sells),
      change: oldest && newest && oldest.price > 0 ? (newest.price / oldest.price - 1) * 100 : 0,
    };
  })();

  const tabs = [["5m", "5m"], ["1h", "1h"], ["1d", "24h"]];
  const up = (s?.change || 0) >= 0;

  return (
    <Panel
      title="Market"
      right={
        <div style={{ display: "flex", background: C.panel2, borderRadius: 7, padding: 2, gap: 2 }}>
          {tabs.map(([k, l]) => (
            <button key={k} onClick={() => setTf(k)} style={{
              fontSize: 11.5, fontWeight: 600, padding: "4px 9px", borderRadius: 5, border: "none", cursor: "pointer",
              background: tf === k ? C.line : "transparent", color: tf === k ? C.bone : C.ash,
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
                color: s.change === 0 ? C.ash : up ? C.jade : "#D4736E",
                background: s.change === 0 ? "transparent" : up ? C.jadeDim : "#3A1A1A",
                padding: s.change === 0 ? 0 : "3px 8px", borderRadius: 6,
              }}>{s.change === 0 ? "—" : `${up ? "↑" : "↓"} ${Math.abs(s.change).toFixed(2)}%`}</span>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 11.5, color: C.ash, marginBottom: 3 }}>Volume</div>
              <div style={{ fontSize: 15, fontWeight: 700, fontFamily: MONO, color: C.bone }}>{fmtKas(s.volume, 2)} KAS</div>
            </div>
          </div>
          <SplitRow leftVal={s.buys} leftLabel="buys" rightVal={s.sells} rightLabel="sells" />
          <SplitRow leftVal={fmtKas(s.buyVol, 1)} leftLabel="buy vol" rightVal={fmtKas(s.sellVol, 1)} rightLabel="sell vol" a={s.buyVol} b={s.sellVol} />
        </>
      )}
    </Panel>
  );
}

/* ================================= HOLDERS ================================ */
const KIND_LABEL = { curve: "Bonding curve", pool: "Pool", burn: "Burned", covenant: "Contract" };

export function HoldersPanel({ tokenId, ticker, wallet }) {
  const [rows, setRows] = useState(null);
  usePoll((set) => getHolders(tokenId).then((x) => set(() => setRows(Array.isArray(x) ? x : []))).catch(() => {}), [tokenId], 25000);
  const wallets = (rows || []).filter((h) => h.kind === "wallet");
  const profiles = useProfiles(wallets.map((h) => h.address).filter(Boolean));
  const top10 = wallets.slice(0, 10).reduce((s, h) => s + (h.share || 0), 0) * 100;

  return (
    <Panel
      title="Holders"
      right={rows ? <span style={{ fontSize: 12, color: C.ash, fontFamily: MONO }}>{wallets.length} · top 10 {top10.toFixed(1)}%</span> : null}
    >
      {!rows ? (
        <div style={{ color: C.ashDim, fontSize: 13 }}>Loading…</div>
      ) : !rows.length ? (
        <div style={{ color: C.ashDim, fontSize: 12.5 }}>No holders yet.</div>
      ) : (
        <div style={{ display: "grid", gap: 8 }}>
          {rows.slice(0, 12).map((h, i) => {
            const mine = wallet && h.address === wallet;
            return (
              <div key={h.owner} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 11, color: C.ashDim, fontFamily: MONO, width: 16 }}>{i + 1}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  {h.kind === "wallet" && h.address
                    ? <WalletLabel wallet={h.address} profiles={profiles} you={!!mine} size={12} avatar={false} />
                    : <span style={{ fontSize: 12, color: h.kind === "burn" ? C.amber : C.jade }}>{KIND_LABEL[h.kind] || h.kind}</span>}
                </span>
                <span style={{ fontSize: 12, fontFamily: MONO, color: C.ash }}>{fmtTokens(h.amount)}</span>
                <span style={{ fontSize: 12, fontFamily: MONO, color: C.ashDim, width: 46, textAlign: "right" }}>{((h.share || 0) * 100).toFixed(1)}%</span>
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
  usePoll((set) => getTrades(tokenId).then((x) => set(() => setRows((x || []).slice(0, 20)))).catch(() => {}), [tokenId], 20000);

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
                style={{ display: "flex", alignItems: "center", gap: 8, textDecoration: "none", padding: "7px 8px", borderRadius: 8 }}
                onMouseEnter={(e) => (e.currentTarget.style.background = C.panel2)}
                onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
                <span style={{ fontSize: 11, fontWeight: 700, width: 34, color: buy ? C.jade : "#D4736E" }}>{buy ? "BUY" : "SELL"}</span>
                <span style={{ flex: 1, fontSize: 12, fontFamily: MONO, color: C.bone }}>
                  {fmtTokens(r.token || 0)} {ticker}
                  {r.phase === "pool" && <span style={{ marginLeft: 6, fontSize: 10.5, color: C.amber }}>pool</span>}
                </span>
                <span style={{ fontSize: 12, fontFamily: MONO, color: C.ash }}>{fmtKas(r.kas || 0, 2)}</span>
                <span style={{ fontSize: 11, color: C.ashDim, width: 34, textAlign: "right" }}>{timeAgo((r.ts || 0) * 1000)}</span>
              </a>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
