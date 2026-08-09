import React, { useState, useEffect, useMemo, useRef } from "react";
import { getTokens, hasApi } from "./api";
import Chart from "./Chart.jsx";

/* ============================================================================
   KForge — permissionless fair-launch launchpad + DEX on Kaspa L1
   Palette sampled from the KForge logo:
     base  #0D1311 (green-black)   jade #00CF9B (#00D4A0→#00BC8B)
     amber #FFAE4F (#FFB958→#FFA345)  jade-halo #0B3027  amber-halo #0B372B
   Signature: the rung-ladder from the logo — bonding-curve progress climbs jade
     rungs; the top rung ignites amber at graduation. On-chain data is always mono
     and links to the explorer (verify it yourself).
   Mock data models our real testnet tokens; wire to /api later.
============================================================================ */

const C = {
  base: "#0D1311", panel: "#111917", panel2: "#0F1614", line: "#1E2A26",
  jade: "#00CF9B", jadeLight: "#00D4A0", jadeDeep: "#00BC8B", jadeDim: "#0B3027",
  amber: "#FFAE4F", amberLight: "#FFB958", amberDeep: "#FFA345", amberDim: "#3A2A12",
  bone: "#E8E4D8", ash: "#7C8783", ashDim: "#4A544F",
};

const fmt = (n) => n.toLocaleString("en-US");
const kas = (sompi) => (sompi / 1e8).toLocaleString("en-US", { maximumFractionDigits: 4 });
const short = (h) => h.slice(0, 8) + "…" + h.slice(-6);
const EXPLORER = "https://explorer-tn10.kaspa.org/txs/";

/* ---- mock tokens modeled on our real on-chain cycles ---- */
const MOCK = [
  {
    id: "a7522544", name: "Ember", ticker: "EMBR",
    desc: "First token forged on the production curve. Full lifecycle proven on-chain.",
    rungCovId: "a7522544185b48e201fbe4ea00537219ad0f06a9805f67f61df97942f8e2f685",
    launchTxid: "7c365b3d60116e62cde5fea347782be7d7403752b0708adddfa4b9b30fc6b53d",
    phase: "Graduated", sold: 800, curveSupply: 800, poolReserve: 200,
    accumulated: 21108404, poolKas: 22108404, poolTok: 191, burned: 8,
    holders: 3, creator: "kaspatest:qz6cek…8se96r6", createdAgo: "2h",
    base: 1000, slope: 1, feeBps: 100,
  },
  {
    id: "3f97b2d8", name: "Cinder", ticker: "CNDR",
    desc: "Freshly launched. The curve is open — climb the rungs to graduation.",
    rungCovId: "3f97b2d89e9bac019a2346f1b10b26c20b6faf3ea5c01c9f44abb0f6feda41fc",
    launchTxid: "b8773d38d89c4aaccf00ecd1084b585d52ca71dad63284ff35d9ef38a55854f3",
    phase: "OnCurve", sold: 0, curveSupply: 800, poolReserve: 200,
    accumulated: 20000000, poolKas: 0, poolTok: 0, burned: 0,
    holders: 0, creator: "kaspatest:qz6cek…8se96r6", createdAgo: "12m",
    base: 1000, slope: 1, feeBps: 100,
  },
  {
    id: "8c6ded68", name: "Quench", ticker: "QNCH",
    desc: "Live pool. Slippage-bounded swaps, ownerless liquidity.",
    rungCovId: "8c6ded6857dc72bcc7308a277826eac003896f4a772ce3ebe8bafd2c80d61d29",
    launchTxid: "f6bedd6686823ebdc8951f25cbe72fa907258de4bc98a9280bb01f4c36ffeb4d",
    phase: "Graduated", sold: 800, curveSupply: 800, poolReserve: 200,
    accumulated: 21108404, poolKas: 22108404, poolTok: 191, burned: 8,
    holders: 5, creator: "kaspatest:qz6cek…8se96r6", createdAgo: "5h",
    base: 1000, slope: 1, feeBps: 100,
  },
  {
    id: "mock_forge", name: "Bellows", ticker: "BLWS",
    desc: "Mid-climb. Buys accumulating toward the graduation threshold.",
    rungCovId: "bellows00000000000000000000000000000000000000000000000000000000",
    launchTxid: "bellowslaunch000000000000000000000000000000000000000000000000000",
    phase: "OnCurve", sold: 520, curveSupply: 800, poolReserve: 200,
    accumulated: 20681301, poolKas: 0, poolTok: 0, burned: 5,
    holders: 4, creator: "kaspatest:qr9x…k2m4p1", createdAgo: "1h",
    base: 1000, slope: 1, feeBps: 100,
  },
];

/* curve cost for buying `qty` at position `sold` (matches saleshard_prod.sil) */
function curveCost(base, slope, sold, qty) {
  return qty * base + slope * (sold * qty + (qty * (qty - 1)) / 2);
}
function spotPrice(t) { return t.base + t.slope * t.sold; }
function poolPrice(t) { return t.poolTok > 0 ? t.poolKas / t.poolTok : 0; }

/* ============================ Rung Ladder (signature) ====================== */
/* Four rungs from the logo. Fill reflects curve progress; top rung = graduation.
   graduated => all jade lit + amber rung blazing. */
function RungLadder({ progress, graduated, size = 132, interactive = false }) {
  // progress 0..1 across the 3 jade rungs; 4th (amber) lights only at graduation
  const rungs = [0, 1, 2]; // jade rungs
  const litJade = graduated ? 3 : Math.min(3, progress * 3);
  const tile = size * 0.24;
  const gap = size * 0.085;
  // positions climb diagonally bottom-left -> top-right, like the logo
  const pos = (i) => ({
    x: i * (tile + gap) * 0.92,
    y: (3 - i) * (tile + gap) * 0.92,
  });
  const total = 4 * tile + 3 * gap;
  return (
    <svg width={size} height={size} viewBox={`-6 -6 ${total + 12} ${total + 12}`}
         style={{ overflow: "visible" }} aria-label="curve progress">
      <defs>
        <linearGradient id="jg" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor={C.jadeDeep} /><stop offset="1" stopColor={C.jadeLight} />
        </linearGradient>
        <linearGradient id="ag" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor={C.amberDeep} /><stop offset="1" stopColor={C.amberLight} />
        </linearGradient>
        <filter id="glowJ" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation={size * 0.045} result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <filter id="glowA" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation={size * 0.07} result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      {rungs.map((i) => {
        const p = pos(i);
        const lit = i < Math.floor(litJade) || (i === Math.floor(litJade) && litJade % 1 > 0);
        const partial = i === Math.floor(litJade) ? litJade % 1 : lit ? 1 : 0;
        const on = graduated || lit;
        return (
          <g key={i} filter={on ? "url(#glowJ)" : undefined}>
            <rect x={p.x} y={p.y} width={tile} height={tile} rx={tile * 0.28}
                  fill={on ? "url(#jg)" : "none"} stroke={on ? "none" : C.jadeDim}
                  strokeWidth="2"
                  opacity={on ? (graduated ? 1 : Math.max(0.35, partial)) : 0.5} />
          </g>
        );
      })}
      {/* amber graduation rung (top-right) */}
      <g filter={graduated ? "url(#glowA)" : undefined}>
        <rect x={pos(3).x} y={pos(3).y} width={tile} height={tile} rx={tile * 0.28}
              fill={graduated ? "url(#ag)" : "none"}
              stroke={graduated ? "none" : C.amberDim} strokeWidth="2"
              opacity={graduated ? 1 : 0.55} />
      </g>
    </svg>
  );
}

/* ================================ Mono link =============================== */
function Tx({ hash, label }) {
  return (
    <a href={EXPLORER + hash} target="_blank" rel="noreferrer" style={{
      fontFamily: "'JetBrains Mono','SF Mono',monospace", fontSize: 12.5,
      color: C.jade, textDecoration: "none", letterSpacing: "-0.02em",
      borderBottom: `1px solid ${C.jadeDim}`, paddingBottom: 1,
    }} title={hash}>{label || short(hash)}</a>
  );
}

function Phase({ phase }) {
  const g = phase === "Graduated";
  const t = phase === "Terminal";
  const col = g ? C.amber : t ? C.amberDeep : C.jade;
  const bg = g ? C.amberDim : C.jadeDim;
  return (
    <span style={{
      fontFamily: "'JetBrains Mono',monospace", fontSize: 11, fontWeight: 600,
      color: col, background: bg, padding: "3px 9px", borderRadius: 5,
      letterSpacing: "0.04em", textTransform: "uppercase",
    }}>{g ? "Pool live" : t ? "Graduating" : "On curve"}</span>
  );
}

/* ================================ Stat ==================================== */
function Stat({ label, value, sub, mono }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: C.ash, letterSpacing: "0.06em",
        textTransform: "uppercase", marginBottom: 5 }}>{label}</div>
      <div style={{ fontSize: 18, color: C.bone, fontWeight: 600,
        fontFamily: mono ? "'JetBrains Mono',monospace" : "inherit",
        letterSpacing: mono ? "-0.02em" : 0 }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: C.ashDim, marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

/* ============================== Token Card ================================ */
function TokenCard({ t, onOpen }) {
  const graduated = t.phase === "Graduated";
  const prog = t.sold / t.curveSupply;
  const price = graduated ? poolPrice(t) : spotPrice(t);
  return (
    <button onClick={() => onOpen(t)} style={{
      textAlign: "left", background: C.panel, border: `1px solid ${C.line}`,
      borderRadius: 16, padding: 20, cursor: "pointer", width: "100%",
      display: "flex", gap: 18, alignItems: "center", transition: "border-color .18s, transform .18s",
    }}
      onMouseEnter={(e) => { e.currentTarget.style.borderColor = graduated ? C.amberDim : C.jadeDim; e.currentTarget.style.transform = "translateY(-2px)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.borderColor = C.line; e.currentTarget.style.transform = "none"; }}>
      <div style={{ flexShrink: 0 }}><RungLadder progress={prog} graduated={graduated} size={92} /></div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
          <span style={{ fontSize: 19, fontWeight: 700, color: C.bone }}>{t.name}</span>
          <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 12,
            color: C.ash }}>{t.ticker}</span>
          <Phase phase={t.phase} />
        </div>
        <div style={{ fontSize: 13.5, color: C.ash, marginBottom: 12, lineHeight: 1.5,
          overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.desc}</div>
        <div style={{ display: "flex", gap: 24 }}>
          <div>
            <div style={{ fontSize: 10.5, color: C.ashDim, textTransform: "uppercase",
              letterSpacing: "0.06em" }}>{graduated ? "Pool price" : "Price"}</div>
            <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 14,
              color: C.bone }}>{fmt(Math.round(price))} <span style={{ color: C.ashDim }}>sompi</span></div>
          </div>
          <div>
            <div style={{ fontSize: 10.5, color: C.ashDim, textTransform: "uppercase",
              letterSpacing: "0.06em" }}>{graduated ? "Liquidity" : "Progress"}</div>
            <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 14, color: C.bone }}>
              {graduated ? `${kas(t.poolKas)} KAS` : `${Math.round(prog * 100)}%`}</div>
          </div>
          <div>
            <div style={{ fontSize: 10.5, color: C.ashDim, textTransform: "uppercase",
              letterSpacing: "0.06em" }}>Holders</div>
            <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 14, color: C.bone }}>{t.holders}</div>
          </div>
        </div>
      </div>
    </button>
  );
}

/* ============================ Trade Panel ================================= */
function TradePanel({ t, wallet, onConnect }) {
  const graduated = t.phase === "Graduated";
  const [qty, setQty] = useState(graduated ? "" : "200");
  const [side, setSide] = useState("buy"); // buy | sell for pool
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);

  const preview = useMemo(() => {
    const q = parseInt(qty) || 0;
    if (!q) return null;
    if (!graduated) {
      const cost = curveCost(t.base, t.slope, t.sold, q);
      const fee = Math.floor(cost * t.feeBps / 10000);
      const burn = Math.floor(q / 100);
      return { cost, fee, principal: cost - fee, toBuyer: q - burn, burn };
    } else {
      // constant product against live reserves
      if (side === "buy") {
        const newKas = t.poolKas + q; // q = KAS in (sompi) — reuse field as KAS for pool buy
        const k = t.poolKas * t.poolTok;
        let newTok = Math.floor(k / newKas); if (newKas * newTok < k) newTok += 1;
        return { kasIn: q, tokensOut: t.poolTok - newTok, priceImpact: ((newKas / newTok) / (t.poolKas / t.poolTok) - 1) * 100 };
      } else {
        const newTok = t.poolTok + q;
        const k = t.poolKas * t.poolTok;
        let newKas = Math.floor(k / newTok); if (newTok * newKas < k) newKas += 1;
        return { tokIn: q, kasOut: t.poolKas - newKas, priceImpact: 0 };
      }
    }
  }, [qty, side, t, graduated]);

  async function act() {
    if (!wallet) { onConnect(); return; }
    setBusy(true); setStatus("Building transaction…");
    // In production: POST /buy/pskt or /swap/pskt -> window.kasware.signPskt -> /submit
    await new Promise((r) => setTimeout(r, 900));
    setStatus("Awaiting wallet signature…");
    await new Promise((r) => setTimeout(r, 1100));
    setStatus("Broadcast — confirming on-chain…");
    await new Promise((r) => setTimeout(r, 900));
    setBusy(false);
    setStatus("done");
  }

  return (
    <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16, padding: 22 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
        <span style={{ fontSize: 15, fontWeight: 700, color: C.bone }}>
          {graduated ? "Swap" : "Buy on curve"}</span>
        {graduated && (
          <div style={{ display: "flex", background: C.panel2, borderRadius: 8, padding: 3, gap: 2 }}>
            {["buy", "sell"].map((s) => (
              <button key={s} onClick={() => setSide(s)} style={{
                fontSize: 12, fontWeight: 600, padding: "5px 12px", borderRadius: 6, border: "none",
                cursor: "pointer", textTransform: "capitalize",
                background: side === s ? (s === "buy" ? C.jadeDim : C.amberDim) : "transparent",
                color: side === s ? (s === "buy" ? C.jade : C.amber) : C.ash,
              }}>{s === "buy" ? "KAS → tok" : "tok → KAS"}</button>
            ))}
          </div>
        )}
      </div>

      <label style={{ fontSize: 11, color: C.ash, textTransform: "uppercase",
        letterSpacing: "0.06em" }}>
        {!graduated ? "Tokens to buy" : side === "buy" ? "KAS in (sompi)" : "Tokens in"}
      </label>
      <input value={qty} onChange={(e) => setQty(e.target.value.replace(/[^0-9]/g, ""))}
        placeholder="0" inputMode="numeric" style={{
          width: "100%", boxSizing: "border-box", marginTop: 7, marginBottom: 16,
          background: C.base, border: `1px solid ${C.line}`, borderRadius: 10,
          color: C.bone, fontSize: 22, fontFamily: "'JetBrains Mono',monospace",
          padding: "13px 15px", outline: "none", letterSpacing: "-0.02em",
        }}
        onFocus={(e) => (e.target.style.borderColor = C.jadeDim)}
        onBlur={(e) => (e.target.style.borderColor = C.line)} />

      {preview && !graduated && (
        <div style={{ display: "grid", gap: 9, marginBottom: 18 }}>
          <Row k="Cost" v={`${kas(preview.cost)} KAS`} />
          <Row k="Protocol fee (1%)" v={`${kas(preview.fee)} KAS`} dim />
          <Row k="You receive" v={`${fmt(preview.toBuyer)} ${t.ticker}`} accent />
          <Row k="Burned (1%)" v={`${preview.burn} ${t.ticker}`} dim />
        </div>
      )}
      {preview && graduated && side === "buy" && (
        <div style={{ display: "grid", gap: 9, marginBottom: 18 }}>
          <Row k="You receive" v={`${fmt(preview.tokensOut)} ${t.ticker}`} accent />
          <Row k="Price impact" v={`${preview.priceImpact.toFixed(2)}%`} dim />
          <Row k="Min received (slippage)" v={`${Math.floor(preview.tokensOut * 0.99)} ${t.ticker}`} dim />
        </div>
      )}
      {preview && graduated && side === "sell" && (
        <div style={{ display: "grid", gap: 9, marginBottom: 18 }}>
          <Row k="You receive" v={`${kas(preview.kasOut)} KAS`} accent />
          <Row k="Min received (slippage)" v={`${kas(Math.floor(preview.kasOut * 0.99))} KAS`} dim />
        </div>
      )}

      {status === "done" ? (
        <div style={{ textAlign: "center", padding: "10px 0" }}>
          <div style={{ color: C.jade, fontSize: 14, fontWeight: 600, marginBottom: 4 }}>
            Confirmed on-chain</div>
          <div style={{ fontSize: 12, color: C.ash }}>Verify it in the explorer.</div>
          <button onClick={() => setStatus(null)} style={{
            marginTop: 12, background: "none", border: `1px solid ${C.line}`, color: C.ash,
            padding: "8px 16px", borderRadius: 8, cursor: "pointer", fontSize: 13 }}>Done</button>
        </div>
      ) : (
        <button onClick={act} disabled={busy} style={{
          width: "100%", padding: "14px", borderRadius: 11, border: "none",
          cursor: busy ? "default" : "pointer", fontSize: 15, fontWeight: 700,
          color: C.base, background: busy ? C.ashDim
            : `linear-gradient(180deg, ${C.jadeLight}, ${C.jadeDeep})`,
          boxShadow: busy ? "none" : `0 0 24px ${C.jadeDim}`,
          transition: "filter .15s",
        }}
          onMouseEnter={(e) => !busy && (e.currentTarget.style.filter = "brightness(1.08)")}
          onMouseLeave={(e) => (e.currentTarget.style.filter = "none")}>
          {busy ? status : wallet ? (graduated ? "Swap" : "Buy") : "Connect Kasware"}
        </button>
      )}
      <div style={{ fontSize: 11.5, color: C.ashDim, marginTop: 12, lineHeight: 1.5, textAlign: "center" }}>
        You sign one transaction. The covenant enforces price, fee, and slippage —
        no admin, no sequencer, no custody.
      </div>
    </div>
  );
}
function Row({ k, v, dim, accent }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
      <span style={{ fontSize: 13, color: dim ? C.ashDim : C.ash }}>{k}</span>
      <span style={{ fontSize: 13.5, fontFamily: "'JetBrains Mono',monospace",
        color: accent ? C.jade : dim ? C.ashDim : C.bone }}>{v}</span>
    </div>
  );
}

/* ============================ Token Detail ================================ */
function TokenDetail({ t, wallet, onConnect, onBack }) {
  const graduated = t.phase === "Graduated";
  const prog = t.sold / t.curveSupply;
  return (
    <div style={{ maxWidth: 1080, margin: "0 auto", padding: "0 24px 80px" }}>
      <button onClick={onBack} style={{ background: "none", border: "none", color: C.ash,
        cursor: "pointer", fontSize: 13, marginBottom: 24, display: "flex", alignItems: "center", gap: 6 }}>
        ← All tokens</button>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: 40, alignItems: "start" }}>
        <div>
          {/* header */}
          <div style={{ display: "flex", gap: 22, alignItems: "center", marginBottom: 28 }}>
            <RungLadder progress={prog} graduated={graduated} size={120} />
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
                <h1 style={{ fontSize: 34, fontWeight: 800, color: C.bone, margin: 0,
                  letterSpacing: "-0.02em" }}>{t.name}</h1>
                <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 15, color: C.ash }}>{t.ticker}</span>
                <Phase phase={t.phase} />
              </div>
              <div style={{ fontSize: 14, color: C.ash, maxWidth: 480, lineHeight: 1.55 }}>{t.desc}</div>
              <div style={{ fontSize: 12, color: C.ashDim, marginTop: 8 }}>
                Created {t.createdAgo} ago by <span style={{ fontFamily: "'JetBrains Mono',monospace" }}>{t.creator}</span>
              </div>
            </div>
          </div>

          {/* price chart — candles/line + timeframes */}
          <div style={{ marginBottom: 20 }}>
            <Chart tokenId={t.id} />
          </div>
          {/* curve progress detail */}
          {!graduated && (
            <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16,
              padding: 22, marginBottom: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
                <span style={{ fontSize: 13, color: C.ash }}>Curve progress to graduation</span>
                <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 13, color: C.jade }}>
                  {fmt(t.sold)} / {fmt(t.curveSupply)} sold</span>
              </div>
              <div style={{ height: 10, background: C.base, borderRadius: 6, overflow: "hidden",
                border: `1px solid ${C.line}` }}>
                <div style={{ width: `${prog * 100}%`, height: "100%",
                  background: `linear-gradient(90deg, ${C.jadeDeep}, ${C.jadeLight})`,
                  boxShadow: `0 0 12px ${C.jade}`, transition: "width .4s" }} />
              </div>
              <div style={{ fontSize: 12, color: C.ashDim, marginTop: 10 }}>
                At {fmt(t.curveSupply)} sold the curve graduates: all accumulated KAS casts into an
                ownerless AMM pool with {fmt(t.poolReserve)} {t.ticker} reserved. Automatic, by covenant.
              </div>
            </div>
          )}

          {/* stats grid */}
          <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16, padding: 24 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 24, rowGap: 26 }}>
              {graduated ? (
                <>
                  <Stat label="Pool price" value={`${fmt(Math.round(poolPrice(t)))}`} sub="sompi / token" mono />
                  <Stat label="Pool liquidity" value={`${kas(t.poolKas)}`} sub="KAS" mono />
                  <Stat label="Token reserve" value={fmt(t.poolTok)} sub={t.ticker} mono />
                  <Stat label="Raised at graduation" value={`${kas(t.accumulated)}`} sub="KAS" mono />
                  <Stat label="Burned on curve" value={fmt(t.burned)} sub={`${t.ticker} (1% of sold)`} mono />
                  <Stat label="Holders" value={fmt(t.holders)} mono />
                </>
              ) : (
                <>
                  <Stat label="Spot price" value={fmt(spotPrice(t))} sub="sompi / token" mono />
                  <Stat label="Accumulated" value={`${kas(t.accumulated)}`} sub="KAS in rung" mono />
                  <Stat label="Sold / supply" value={`${fmt(t.sold)}/${fmt(t.curveSupply)}`} mono />
                  <Stat label="Pool reserve" value={fmt(t.poolReserve)} sub={`${t.ticker} held for pool`} mono />
                  <Stat label="Burned" value={fmt(t.burned)} sub={t.ticker} mono />
                  <Stat label="Holders" value={fmt(t.holders)} mono />
                </>
              )}
            </div>
          </div>

          {/* on-chain provenance — the "verify it yourself" block */}
          <div style={{ background: C.panel2, border: `1px solid ${C.line}`, borderRadius: 16,
            padding: 22, marginTop: 20 }}>
            <div style={{ fontSize: 12, color: C.ash, textTransform: "uppercase",
              letterSpacing: "0.06em", marginBottom: 14 }}>On-chain — verify it yourself</div>
            <div style={{ display: "grid", gap: 12 }}>
              <ProvRow k="Launch tx" hash={t.launchTxid} />
              <ProvRow k="Rung covenant" hash={t.rungCovId} noLink />
            </div>
            <div style={{ fontSize: 11.5, color: C.ashDim, marginTop: 14, lineHeight: 1.55 }}>
              No admin key can pause, edit, or drain this token or its pool. The rules are the
              covenant; the ledger is the truth.
            </div>
          </div>
        </div>

        {/* right rail: trade */}
        <div style={{ position: "sticky", top: 24 }}>
          <TradePanel t={t} wallet={wallet} onConnect={onConnect} />
        </div>
      </div>
    </div>
  );
}
function ProvRow({ k, hash, noLink }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16 }}>
      <span style={{ fontSize: 13, color: C.ash }}>{k}</span>
      {noLink
        ? <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 12.5, color: C.ash }}>{short(hash)}</span>
        : <Tx hash={hash} />}
    </div>
  );
}

/* ============================== Launch modal ============================== */
function LaunchModal({ onClose, wallet, onConnect }) {
  const [name, setName] = useState("");
  const [ticker, setTicker] = useState("");
  const [desc, setDesc] = useState("");
  const [busy, setBusy] = useState(false);
  const valid = name.trim() && ticker.trim();
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(3,6,5,.8)",
      backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center",
      zIndex: 50, padding: 24 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: C.panel,
        border: `1px solid ${C.line}`, borderRadius: 20, padding: 30, width: 460, maxWidth: "100%" }}>
        <div style={{ display: "flex", gap: 14, alignItems: "center", marginBottom: 6 }}>
          <RungLadder progress={0} graduated={false} size={54} />
          <h2 style={{ fontSize: 22, fontWeight: 800, color: C.bone, margin: 0 }}>Forge a token</h2>
        </div>
        <p style={{ fontSize: 13.5, color: C.ash, lineHeight: 1.55, marginBottom: 22 }}>
          Fair launch on an open bonding curve. No pre-mine, no allocation — you buy on the
          same curve as everyone. The mint authority dies at launch.
        </p>
        <Field label="Name" value={name} onChange={setName} placeholder="Ember" />
        <Field label="Ticker" value={ticker} onChange={(v) => setTicker(v.toUpperCase().slice(0, 6))} placeholder="EMBR" mono />
        <Field label="Description" value={desc} onChange={setDesc} placeholder="What is it?" area />
        <div style={{ background: C.panel2, borderRadius: 10, padding: 14, margin: "6px 0 20px",
          display: "grid", gap: 8 }}>
          <Row k="Curve" v="base 1000 · slope 1" dim />
          <Row k="Graduation at" v="800 sold → AMM pool" dim />
          <Row k="Fees" v="1% protocol · 1% burn" dim />
          <Row k="Creation fee" v="small spam gate" dim />
        </div>
        <button onClick={() => { if (!wallet) return onConnect(); setBusy(true); }} disabled={!valid || busy}
          style={{ width: "100%", padding: 14, borderRadius: 11, border: "none",
            cursor: valid && !busy ? "pointer" : "default", fontWeight: 700, fontSize: 15, color: C.base,
            background: valid ? `linear-gradient(180deg,${C.amberLight},${C.amberDeep})` : C.ashDim,
            boxShadow: valid ? `0 0 24px ${C.amberDim}` : "none" }}>
          {busy ? "Forging…" : wallet ? "Launch on curve" : "Connect Kasware to launch"}
        </button>
      </div>
    </div>
  );
}
function Field({ label, value, onChange, placeholder, mono, area }) {
  const P = area ? "textarea" : "input";
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={{ fontSize: 11, color: C.ash, textTransform: "uppercase",
        letterSpacing: "0.06em" }}>{label}</label>
      <P value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        rows={area ? 3 : undefined} style={{ width: "100%", boxSizing: "border-box", marginTop: 6,
          background: C.base, border: `1px solid ${C.line}`, borderRadius: 9, color: C.bone,
          fontSize: 15, padding: "11px 13px", outline: "none", resize: "none",
          fontFamily: mono ? "'JetBrains Mono',monospace" : "inherit" }}
        onFocus={(e) => (e.target.style.borderColor = C.jadeDim)}
        onBlur={(e) => (e.target.style.borderColor = C.line)} />
    </div>
  );
}


/* map API TokenView (snake_case, from the indexer) -> UI token shape */
function fromApi(v) {
  return {
    id: v.id, name: v.name || "Unnamed", ticker: v.ticker || "",
    desc: (v.descriptor && v.descriptor.desc) || "On-chain token on KForge.",
    rungCovId: v.rung_cov_id, launchTxid: v.launch_txid,
    phase: v.phase, sold: v.sold, curveSupply: v.curve_supply, poolReserve: v.pool_reserve,
    accumulated: v.accumulated, poolKas: v.pool_kas, poolTok: v.pool_tok, burned: v.burned,
    holders: v.holders || 0, creator: v.creator || "—", createdAgo: v.createdAgo || "",
    base: v.base || 1000, slope: v.slope || 1, feeBps: v.fee_bps || 100,
  };
}

/* ================================= App ==================================== */
export default function App() {
  const [view, setView] = useState("home"); // home | token
  const [active, setActive] = useState(null);
  const [wallet, setWallet] = useState(null);
  const [launching, setLaunching] = useState(false);
  const [filter, setFilter] = useState("all"); // all | curve | pool
  const [tokens, setTokens] = useState(MOCK);
  useEffect(() => {
    // if an API is configured (VITE_API_BASE), fetch live tokens; else keep MOCK
    if (!hasApi()) return;
    getTokens()
      .then((rows) => { if (Array.isArray(rows) && rows.length) setTokens(rows.map(fromApi)); })
      .catch((e) => console.warn("API tokens fetch failed, using mock:", e));
  }, []);

  const connect = () => setWallet("kaspatest:qz6cek…8se96r6");
  const open = (t) => { setActive(t); setView("token"); window.scrollTo(0, 0); };

  const shown = tokens.filter((t) =>
    filter === "all" ? true : filter === "curve" ? t.phase !== "Graduated" : t.phase === "Graduated");

  return (
    <div style={{ minHeight: "100vh", background: C.base, color: C.bone,
      fontFamily: "'Inter',system-ui,sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap');
        * { -webkit-font-smoothing: antialiased; }
        ::selection { background: ${C.jadeDim}; color: ${C.jadeLight}; }
        @media (max-width: 860px) {
          .kf-detail-grid { grid-template-columns: 1fr !important; }
          .kf-home-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>

      {/* ambient forge glow top-right */}
      <div style={{ position: "fixed", top: -160, right: -120, width: 480, height: 480,
        background: `radial-gradient(circle, ${C.amberDim}, transparent 70%)`, pointerEvents: "none",
        opacity: 0.6 }} />
      <div style={{ position: "fixed", bottom: -200, left: -140, width: 520, height: 520,
        background: `radial-gradient(circle, ${C.jadeDim}, transparent 70%)`, pointerEvents: "none",
        opacity: 0.5 }} />

      {/* nav */}
      <nav style={{ position: "sticky", top: 0, zIndex: 40, background: "rgba(13,19,17,.82)",
        backdropFilter: "blur(12px)", borderBottom: `1px solid ${C.line}`, marginBottom: 40 }}>
        <div style={{ maxWidth: 1080, margin: "0 auto", padding: "16px 24px", display: "flex",
          alignItems: "center", justifyContent: "space-between" }}>
          <button onClick={() => setView("home")} style={{ background: "none", border: "none",
            cursor: "pointer", display: "flex", alignItems: "center", gap: 11 }}>
            <RungLadder progress={0.66} graduated size={30} />
            <span style={{ fontSize: 19, fontWeight: 800, color: C.bone, letterSpacing: "-0.02em" }}>KForge</span>
          </button>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <button onClick={() => setLaunching(true)} style={{ background: "none",
              border: `1px solid ${C.line}`, color: C.bone, padding: "9px 16px", borderRadius: 9,
              cursor: "pointer", fontSize: 14, fontWeight: 600 }}>Forge token</button>
            <button onClick={connect} style={{ padding: "9px 18px", borderRadius: 9, border: "none",
              cursor: "pointer", fontSize: 14, fontWeight: 700, color: C.base,
              background: `linear-gradient(180deg,${C.jadeLight},${C.jadeDeep})`,
              fontFamily: wallet ? "'JetBrains Mono',monospace" : "inherit" }}>
              {wallet ? wallet.slice(0, 14) + "…" : "Connect"}</button>
          </div>
        </div>
      </nav>

      {view === "home" && (
        <div style={{ maxWidth: 1080, margin: "0 auto", padding: "0 24px 80px" }}>
          {/* hero */}
          <div style={{ padding: "24px 0 48px", maxWidth: 720 }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: C.panel,
              border: `1px solid ${C.line}`, borderRadius: 100, padding: "6px 14px", marginBottom: 24 }}>
              <span style={{ width: 7, height: 7, borderRadius: 4, background: C.jade,
                boxShadow: `0 0 8px ${C.jade}` }} />
              <span style={{ fontSize: 12.5, color: C.ash }}>Live on Kaspa testnet-10 · fully on-chain</span>
            </div>
            <h1 style={{ fontSize: 52, fontWeight: 800, lineHeight: 1.05, margin: "0 0 20px",
              letterSpacing: "-0.03em", color: C.bone }}>
              Fair launches that <span style={{
                background: `linear-gradient(120deg,${C.jadeLight},${C.amber})`,
                WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>no one controls.</span>
            </h1>
            <p style={{ fontSize: 17.5, color: C.ash, lineHeight: 1.6, margin: "0 0 32px" }}>
              A launchpad and DEX built entirely from Kaspa covenants. Tokens climb a bonding
              curve and graduate into an ownerless pool — no admin key, no sequencer, no custody.
              Every rule is on-chain, and you can check it yourself.
            </p>
            <div style={{ display: "flex", gap: 12 }}>
              <button onClick={() => setLaunching(true)} style={{ padding: "13px 24px", borderRadius: 11,
                border: "none", cursor: "pointer", fontSize: 15, fontWeight: 700, color: C.base,
                background: `linear-gradient(180deg,${C.amberLight},${C.amberDeep})`,
                boxShadow: `0 0 28px ${C.amberDim}` }}>Forge a token</button>
              <button onClick={() => document.getElementById("tokens")?.scrollIntoView({ behavior: "smooth" })}
                style={{ padding: "13px 24px", borderRadius: 11, border: `1px solid ${C.line}`,
                  color: C.bone, background: "none", cursor: "pointer", fontSize: 15, fontWeight: 600 }}>
                Explore tokens</button>
            </div>
          </div>

          {/* three-property strip — the differentiators, encoded not decorated */}
          <div className="kf-home-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)",
            gap: 16, marginBottom: 56 }}>
            {[
              ["No admin key", "Mints, pools, and liquidity can't be paused, edited, or drained. Not policy — structure."],
              ["No sequencer", "Kaspa's blockDAG orders every trade natively. Nothing sits between you and settlement."],
              ["Provably on-chain", "Standard KCC20, covenant-enforced. Don't trust the claim — read the txids."],
            ].map(([h, b], i) => (
              <div key={i} style={{ background: C.panel, border: `1px solid ${C.line}`,
                borderRadius: 14, padding: 20 }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: C.bone, marginBottom: 7 }}>{h}</div>
                <div style={{ fontSize: 13, color: C.ash, lineHeight: 1.55 }}>{b}</div>
              </div>
            ))}
          </div>

          {/* token list */}
          <div id="tokens" style={{ display: "flex", alignItems: "center", justifyContent: "space-between",
            marginBottom: 20 }}>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: C.bone, margin: 0 }}>Tokens</h2>
            <div style={{ display: "flex", background: C.panel, borderRadius: 9, padding: 3, gap: 2 }}>
              {[["all", "All"], ["curve", "On curve"], ["pool", "Pools"]].map(([k, l]) => (
                <button key={k} onClick={() => setFilter(k)} style={{ fontSize: 13, fontWeight: 600,
                  padding: "7px 14px", borderRadius: 6, border: "none", cursor: "pointer",
                  background: filter === k ? C.line : "transparent",
                  color: filter === k ? C.bone : C.ash }}>{l}</button>
              ))}
            </div>
          </div>
          <div style={{ display: "grid", gap: 14 }}>
            {shown.map((t) => <TokenCard key={t.id} t={t} onOpen={open} />)}
          </div>
        </div>
      )}

      {view === "token" && active && (
        <TokenDetail t={active} wallet={wallet} onConnect={connect} onBack={() => setView("home")} />
      )}

      {launching && <LaunchModal onClose={() => setLaunching(false)} wallet={wallet} onConnect={connect} />}

      <footer style={{ borderTop: `1px solid ${C.line}`, marginTop: 40 }}>
        <div style={{ maxWidth: 1080, margin: "0 auto", padding: "28px 24px", display: "flex",
          justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <RungLadder progress={0.66} graduated size={22} />
            <span style={{ fontSize: 13, color: C.ash }}>KForge · permissionless by construction</span>
          </div>
          <div style={{ fontSize: 12, color: C.ashDim, fontFamily: "'JetBrains Mono',monospace" }}>
            testnet-10 · KCC20
          </div>
        </div>
      </footer>
    </div>
  );
}
