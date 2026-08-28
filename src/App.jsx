import React, { useState, useEffect, useMemo, useRef } from "react";
import { sellPskt, sellExecute, sellDeposit, submitSigned, buyDeposit, buyExecute, getTokens, hasApi, getTrades, getHoldings, graduate, swapDeposit, swapExecute, API_BASE } from "./api";

// Convert our backend "PSKB"+hex bundle into the Kasware signPskt txJsonString schema.
// fundingIndex = the input the wallet signs (buy: 2; sell: last input).
async function toKaswareTx(psktStr, buyerAddr, fundingIndex) {
  const hex = psktStr.startsWith("PSKB") ? psktStr.slice(4) : psktStr;
  const raw = new TextDecoder().decode(Uint8Array.from(hex.match(/../g).map((b) => parseInt(b, 16))));
  const pskt = JSON.parse(raw)[0];
  const inputs = [];
  for (let i = 0; i < pskt.inputs.length; i++) {
    const inp = pskt.inputs[i], ue = inp.utxoEntry || {}, op = inp.previousOutpoint || {};
    const address = i === fundingIndex ? buyerAddr : await window.kasware.getP2shAddress(ue.scriptPublicKey);
    inputs.push({
      transactionId: op.transactionId, index: op.index, sequence: String(inp.sequence ?? 0),
      sigOpCount: i === fundingIndex ? 1 : (inp.sigOpCount ?? 0), signatureScript: "",
      utxo: { address, amount: String(ue.amount ?? 0), scriptPublicKey: ue.scriptPublicKey,
              blockDaaScore: String(ue.blockDaaScore ?? 0), isCoinbase: !!ue.isCoinbase },
    });
  }
  const outputs = [];
  for (const o of (pskt.outputs || [])) {
    outputs.push({ value: String(o.amount ?? 0), scriptPublicKey: o.scriptPublicKey,
                   address: await window.kasware.getP2shAddress(o.scriptPublicKey) });
  }
  return JSON.stringify({ id: "0".repeat(64), version: 0, inputs, outputs,
    lockTime: "0", subnetworkId: "0".repeat(40), gas: "0", payload: "" });
}

// KCC20 balances can't be discovered on-chain (amount is baked into the P2SH covenant address, and
// the token isn't at the holder's P2PK address). So we track the user's balance client-side from their
// own buys/sells here. Robust cross-device tracking would need a forward balance indexer (future).
function balKey(wallet, tokenId) { return `kforge_bal_${wallet}_${tokenId}`; }
function getBalance(wallet, tokenId) {
  try { return parseInt(localStorage.getItem(balKey(wallet, tokenId)) || "0", 10) || 0; } catch { return 0; }
}
function addBalance(wallet, tokenId, deltaRaw) {
  try {
    const cur = getBalance(wallet, tokenId);
    const next = Math.max(0, cur + deltaRaw);
    localStorage.setItem(balKey(wallet, tokenId), String(next));
    return next;
  } catch { return 0; }
}
import Chart from "./Chart.jsx";
import LaunchModal from "./LaunchModal.jsx";
import DefaultToken from "./DefaultToken.jsx";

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
/* token counts are stored internally in LOTS (1 lot = 1,000,000 real tokens).
   fmtTokens renders a lot value as a real-token string: 800 -> "800M", 1000 -> "1B". */
const LOT = 1_000_000;
const fmtTokens = (lots) => {
  const n = (lots || 0) * LOT;
  if (n >= 1e9) return `${(n / 1e9).toLocaleString("en-US", { maximumFractionDigits: 2 })}B`;
  if (n >= 1e6) return `${(n / 1e6).toLocaleString("en-US", { maximumFractionDigits: 2 })}M`;
  if (n >= 1e3) return `${(n / 1e3).toLocaleString("en-US", { maximumFractionDigits: 1 })}K`;
  return n.toLocaleString("en-US");
};
const kas = (sompi) => (sompi / 1e8).toLocaleString("en-US", { maximumFractionDigits: 4 });
// KForge unit display. Prices/amounts are sompi under the hood (1 KAS = 1e8 sompi).
// Show KAS by default; tiny curve prices use subscript-zero notation (0.0₄12 = 0.0000012).
const SOMPI = 1e8;
function subZero(x) {
  // x is a small positive number < 1; render leading-zero count as subscript
  const s = x.toExponential(3);           // e.g. "1.234e-6"
  const m = s.match(/^(\d\.\d+)e-(\d+)$/);
  if (!m) return x.toPrecision(3);
  const digits = m[1].replace(".", "");
  const zeros = parseInt(m[2], 10) - 1;   // leading zeros after decimal
  const subs = "\u2080\u2081\u2082\u2083\u2084\u2085\u2086\u2087\u2088\u2089";
  const sub = String(zeros).split("").map(d => subs[+d]).join("");
  return `0.0${sub}${digits.slice(0,3)}`;
}
function fmtPrice(sompi, unit) {
  if (unit === "sompi") return `${Math.round(sompi).toLocaleString("en-US")} sompi`;
  const k = sompi / SOMPI;
  if (k === 0) return "0 KAS";
  if (k >= 0.001) return `${k.toLocaleString("en-US", { maximumFractionDigits: 6 })} KAS`;
  return `${subZero(k)} KAS`;
}
function fmtKas(sompi, unit) {
  if (unit === "sompi") return `${Math.round(sompi).toLocaleString("en-US")} sompi`;
  return `${(sompi / SOMPI).toLocaleString("en-US", { maximumFractionDigits: 4 })} KAS`;
}

const short = (h) => h.slice(0, 8) + "…" + h.slice(-6);
const EXPLORER = "https://explorer-tn10.kaspa.org/txs/";

/* ---- mock tokens modeled on our real on-chain cycles ---- */
const MOCK = [];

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
  // geometry matched to the real logo: tile ~ 0.36 of the span, step = 0.93*tile
  // (tiles are large and overlap corners on the diagonal, generously spaced)
  const tile = size * 0.355;
  const step = tile * 0.93;            // horizontal & vertical advance per tile
  const pos = (i) => ({
    x: i * step,
    y: (3 - i) * step,
  });
  const total = tile + 3 * step;       // full diagonal extent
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
            <rect x={p.x} y={p.y} width={tile} height={tile} rx={tile * 0.26}
                  fill={on ? "url(#jg)" : "none"} stroke={on ? "none" : C.jadeDim}
                  strokeWidth="2"
                  opacity={on ? (graduated ? 1 : Math.max(0.35, partial)) : 0.5} />
          </g>
        );
      })}
      {/* amber graduation rung (top-right) */}
      <g filter={graduated ? "url(#glowA)" : undefined}>
        <rect x={pos(3).x} y={pos(3).y} width={tile} height={tile} rx={tile * 0.26}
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

/* token identity avatar: uploaded image if present, else neutral DefaultToken.
   The rung-ladder becomes a small progress badge in the corner. */
function TokenAvatar({ t, size = 92 }) {
  // uploaded image if present, else the KForge anvil default.
  // legacy ipfs:// descriptors still resolve via gateway; new ones are API-served.
  const img = !t.image ? "/default-token.png"
    : t.image.startsWith("ipfs://") ? `https://ipfs.io/ipfs/${t.image.slice(7)}`
    : t.image.startsWith("http") ? t.image
    : `${API_BASE}/img/${t.image}`;
  return (
    <div style={{ width: size, height: size, borderRadius: size * 0.22, overflow: "hidden",
      border: `1px solid ${C.line}`, background: C.base, flexShrink: 0 }}>
      <img src={img} alt={t.name}
        style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    </div>
  );
}

function TokenCard({ t, onOpen, unit = "kas" }) {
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
      <TokenAvatar t={t} size={92} />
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
              color: C.bone }}>{fmtPrice(price, unit)}</div>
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
  const terminal = !graduated && t.sold >= t.curveSupply;   // fully sold, ready to graduate
  const [qty, setQty] = useState(graduated ? "" : String(Math.min(200, Math.max(1, (t.curveSupply||800) - (t.sold||0)))));
  const [side, setSide] = useState("buy"); // buy | sell for pool
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);
  const [holdings, setHoldings] = useState(null); // on-chain balance (raw)
  const refreshHoldings = React.useCallback(() => {
    if (!wallet || !t?.rungCovId) { setHoldings(null); return; }
    getHoldings(t.rungCovId, wallet).then(r => setHoldings(r.balanceRaw)).catch(() => setHoldings(null));
  }, [wallet, t]);
  useEffect(() => { refreshHoldings(); }, [refreshHoldings]);

  const preview = useMemo(() => {
    const q = parseInt(qty) || 0;
    if (!q) return null;
    if (!graduated) {
      if (side === "sell") {
        // refund for moving sold -> sold-q (mirror of the buy integral). Requires q <= sold.
        if (q > t.sold) return { sellErr: `Only ${t.sold} sold on curve` };
        const s = t.sold;
        const refund = q*t.base + t.slope*((s - q)*q + (q*(q-1))/2);
        const fee = Math.floor(refund * t.feeBps / 10000);
        return { refund, fee, payout: refund - fee, tokIn: q };
      }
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

  async function doGraduate() {
    try {
      setBusy(true); setStatus("Graduating to AMM…");
      const res = await graduate(t.rungCovId);
      setStatus(`Graduated — pool live (${(res.txid||"").slice(0,10)}…)`);
      setTimeout(() => window.location.reload(), 4000);
    } catch (e) { setStatus(`Graduate failed: ${e.message || e}`); } finally { setBusy(false); }
  }
  async function act() {
    if (!wallet) { onConnect(); return; }
    if (graduated) {
      // AMM swap (direction 0: KAS -> token). Mirrors buy: deposit KAS (v0 send), server assembles the
      // keyless pool swap, swapper receives itype=0x01 owned tokens.
      const addKas = parseInt(qty, 10);
      if (!addKas || addKas <= 0) { setStatus("Enter KAS amount (sompi)"); return; }
      try {
        setBusy(true); setStatus("Building swap…");
        const { depositAddr, costSompi } = await swapDeposit({ tokenId: t.rungCovId, addKas, buyer: wallet });
        setStatus("Awaiting wallet signature…");
        await window.kasware.sendKaspa(depositAddr, Number(costSompi));
        let txid = null; let lastErr = null;
        for (let i = 0; i < 40; i++) {
          setStatus(`Confirming swap… (${i * 2}s)`);
          try { const res = await swapExecute({ tokenId: t.rungCovId, addKas, buyer: wallet }); txid = res.txid; break; }
          catch (e) { lastErr = e; await new Promise(r => setTimeout(r, 2000)); }
        }
        if (!txid) throw new Error("swap not completed: " + (lastErr?.message || "deposit not seen yet — it may still settle"));
        setStatus(`Swapped — ${txid.slice(0,10)}…`); setTimeout(refreshHoldings, 4000);
      } catch (e) { setStatus(`Error: ${e.message || e}`); } finally { setBusy(false); }
      return;
    }
    const q = parseInt(qty, 10);
    if (!q || q <= 0) { setStatus("Enter a quantity"); return; }
    try {
      setBusy(true); setStatus("Building transaction…");
      if (side === "sell") {
        // Ownership sell (Model A): the seller's tokens are itype=0x01 owned by a SellAuth covenant that
        // binds proceeds to their address. To sell, they fund a small SellAuth proof deposit (v0 send),
        // then the server assembles + broadcasts the sell. Proceeds can ONLY go to the seller.
        const sellerBalance = (holdings != null ? holdings : getBalance(wallet, t.rungCovId));
        if (!sellerBalance || sellerBalance < q * 1_000_000) { setStatus("Not enough balance to sell"); setBusy(false); return; }
        const { depositAddr, costSompi } = await sellDeposit({ tokenId: t.rungCovId, qty: q, buyer: wallet });
        setStatus("Awaiting wallet signature…");
        await window.kasware.sendKaspa(depositAddr, Number(costSompi));
        let txid = null; let lastErr = null;
        for (let i = 0; i < 40; i++) {
          setStatus(`Confirming sell… (${i * 2}s)`);
          try { const res = await sellExecute({ tokenId: t.rungCovId, qty: q, buyer: wallet }); txid = res.txid; break; }
          catch (e) { lastErr = e; await new Promise(r => setTimeout(r, 2000)); }
        }
        if (!txid) throw new Error("sell not completed: " + (lastErr?.message || "proof deposit not seen yet — it may still settle"));
        addBalance(wallet, t.rungCovId, -(q * 1_000_000));
        setStatus(`Confirmed — ${txid.slice(0,10)}…`); setTimeout(refreshHoldings, 4000);
      } else {
        // Two-tx trustless buy: (1) pay exact cost into the deposit covenant via a plain v0 send, (2) server broadcasts the covenant buy tx.
        const { depositAddr, costSompi } = await buyDeposit({ tokenId: t.rungCovId, qty: q, buyer: wallet });
        setStatus("Awaiting wallet signature…");
        const depositTxid = await window.kasware.sendKaspa(depositAddr, Number(costSompi));
        // The deposit is broadcast; wait for it to enter the UTXO set, then the server assembles the buy.
        let txid = null; let lastErr = null;
        for (let i = 0; i < 40; i++) {
          setStatus(`Confirming deposit… (${i * 2}s)`);
          try { const res = await buyExecute({ tokenId: t.rungCovId, qty: q, buyer: wallet, depositTxid }); txid = res.txid; break; }
          catch (e) { lastErr = e; await new Promise(r => setTimeout(r, 2000)); }
        }
        if (!txid) throw new Error("buy not completed: " + (lastErr?.message || "deposit not seen — it may still settle; check your wallet shortly"));
        addBalance(wallet, t.rungCovId, (q - Math.floor(q/100)) * 1_000_000);
        setStatus(`Confirmed — ${txid.slice(0,10)}…`); setTimeout(refreshHoldings, 4000);
      }
    } catch (e) {
      setStatus(`Error: ${e.message || e}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16, padding: 22 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
        <span style={{ fontSize: 15, fontWeight: 700, color: C.bone }}>
          {graduated ? "Swap" : side === "buy" ? "Buy on curve" : "Sell to curve"}</span>
        {(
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
        {!graduated ? (side === "buy" ? "Tokens to buy" : "Tokens to sell") : side === "buy" ? "KAS in (sompi)" : "Tokens in"}
      </label>
      {wallet && holdings != null && holdings > 0 && (
        <div style={{ fontSize: 11, color: C.jade, marginTop: 4, fontFamily: "'JetBrains Mono',monospace" }}>
          You hold: {fmtTokens(Math.floor(holdings / 1_000_000))} {t.ticker}
        </div>
      )}
      <input value={qty} onChange={(e) => setQty(e.target.value.replace(/[^0-9]/g, ""))}
        placeholder="0" inputMode="numeric" style={{
          width: "100%", boxSizing: "border-box", marginTop: 7, marginBottom: 16,
          background: C.base, border: `1px solid ${C.line}`, borderRadius: 10,
          color: C.bone, fontSize: 22, fontFamily: "'JetBrains Mono',monospace",
          padding: "13px 15px", outline: "none", letterSpacing: "-0.02em",
        }}
        onFocus={(e) => (e.target.style.borderColor = C.jadeDim)}
        onBlur={(e) => (e.target.style.borderColor = C.line)} />

      {preview && !graduated && side === "sell" && (
        <div style={{ display: "grid", gap: 9, marginBottom: 18 }}>
          {preview.sellErr ? (
            <Row k="—" v={preview.sellErr} dim />
          ) : (<>
            <Row k="You sell" v={`${fmtTokens(preview.tokIn)} ${t.ticker}`} />
            <Row k="Refund" v={`${kas(preview.refund)} KAS`} />
            <Row k="Protocol fee (1%)" v={`${kas(preview.fee)} KAS`} dim />
            <Row k="You receive" v={`${kas(preview.payout)} KAS`} accent />
          </>)}
        </div>
      )}
      {preview && !graduated && side === "buy" && (
        <div style={{ display: "grid", gap: 9, marginBottom: 18 }}>
          <Row k="Cost" v={`${kas(preview.cost)} KAS`} />
          <Row k="Protocol fee (1%)" v={`${kas(preview.fee)} KAS`} dim />
          <Row k="You receive" v={`${fmtTokens(preview.toBuyer)} ${t.ticker}`} accent />
          <Row k="Burned (1%)" v={`${fmtTokens(preview.burn)} ${t.ticker}`} dim />
        </div>
      )}
      {preview && graduated && side === "buy" && (
        <div style={{ display: "grid", gap: 9, marginBottom: 18 }}>
          <Row k="You receive" v={`${fmtTokens(preview.tokensOut)} ${t.ticker}`} accent />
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
        <button onClick={terminal ? doGraduate : act} disabled={busy} style={{
          width: "100%", padding: "14px", borderRadius: 11, border: "none",
          cursor: busy ? "default" : "pointer", fontSize: 15, fontWeight: 700,
          color: C.base, background: busy ? C.ashDim
            : `linear-gradient(180deg, ${C.jadeLight}, ${C.jadeDeep})`,
          boxShadow: busy ? "none" : `0 0 24px ${C.jadeDim}`,
          transition: "filter .15s",
        }}
          onMouseEnter={(e) => !busy && (e.currentTarget.style.filter = "brightness(1.08)")}
          onMouseLeave={(e) => (e.currentTarget.style.filter = "none")}>
          {busy ? status : wallet ? (terminal ? "Graduate to AMM" : graduated ? "Swap" : side === "buy" ? "Buy" : "Sell") : "Connect Kasware"}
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
  const [unit, setUnit] = React.useState("kas");
  const graduated = t.phase === "Graduated";
  const prog = t.sold / t.curveSupply;
  return (
    <div style={{ maxWidth: 1080, margin: "0 auto", padding: "0 24px 80px" }}>
      <button onClick={onBack} style={{ background: "none", border: "none", color: C.ash,
        cursor: "pointer", fontSize: 13, marginBottom: 24, display: "flex", alignItems: "center", gap: 6 }}>
        ← All tokens</button>
      <div style={{ display: "inline-flex", marginLeft: 16, background: C.panel, borderRadius: 8, padding: 3, gap: 2, verticalAlign: "middle" }}>
        {["kas","sompi"].map((u) => (
          <button key={u} onClick={() => setUnit(u)} style={{ fontSize: 11, fontWeight: 600, padding: "4px 10px", borderRadius: 6, border: "none", cursor: "pointer", textTransform: "uppercase", fontFamily: "'JetBrains Mono',monospace", background: unit===u ? C.line : "transparent", color: unit===u ? C.bone : C.ash }}>{u}</button>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: 40, alignItems: "start" }}>
        <div>
          {/* header */}
          <div style={{ display: "flex", gap: 22, alignItems: "center", marginBottom: 28 }}>
            <TokenAvatar t={t} size={112} />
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
            <Chart tokenId={t.id} token={t} />
          </div>
          {/* curve progress detail */}
          {!graduated && (
            <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16,
              padding: 22, marginBottom: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
                <span style={{ fontSize: 13, color: C.ash }}>Curve progress to graduation</span>
                <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 13, color: C.jade }}>
                  {fmtTokens(t.sold)} / {fmtTokens(t.curveSupply)} sold</span>
              </div>
              <div style={{ height: 10, background: C.base, borderRadius: 6, overflow: "hidden",
                border: `1px solid ${C.line}` }}>
                <div style={{ width: `${prog * 100}%`, height: "100%",
                  background: `linear-gradient(90deg, ${C.jadeDeep}, ${C.jadeLight})`,
                  boxShadow: `0 0 12px ${C.jade}`, transition: "width .4s" }} />
              </div>
              <div style={{ fontSize: 12, color: C.ashDim, marginTop: 10 }}>
                At {fmtTokens(t.curveSupply)} sold the curve graduates: all accumulated KAS casts into an
                ownerless AMM pool with {fmtTokens(t.poolReserve)} {t.ticker} reserved. Automatic, by covenant.
              </div>
            </div>
          )}

          {/* stats grid */}
          <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16, padding: 24 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 24, rowGap: 26 }}>
              {graduated ? (
                <>
                  <Stat label="Pool price" value={fmtPrice(poolPrice(t), unit)} sub="per token" mono />
                  <Stat label="Pool liquidity" value={`${kas(t.poolKas)}`} sub="KAS" mono />
                  <Stat label="Token reserve" value={fmtTokens(t.poolTok)} sub={t.ticker} mono />
                  <Stat label="Raised at graduation" value={`${kas(t.accumulated)}`} sub="KAS" mono />
                  <Stat label="Burned on curve" value={fmtTokens(t.burned)} sub={`${t.ticker} (1% of sold)`} mono />
                  <Stat label="Holders" value={fmt(t.holders)} mono />
                </>
              ) : (
                <>
                  <Stat label="Spot price" value={fmtPrice(spotPrice(t), unit)} sub="per token" mono />
                  <Stat label="Accumulated" value={`${kas(t.accumulated)}`} sub="KAS in rung" mono />
                  <Stat label="Sold / supply" value={`${fmtTokens(t.sold)}/${fmtTokens(t.curveSupply)}`} mono />
                  <Stat label="Pool reserve" value={fmtTokens(t.poolReserve)} sub={`${t.ticker} held for pool`} mono />
                  <Stat label="Burned" value={fmtTokens(t.burned)} sub={t.ticker} mono />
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
          <TradesFeed tokenId={t.id} ticker={t.ticker} unit={unit} />

        {/* right rail: trade */}
        <div style={{ position: "sticky", top: 24 }}>
          <TradePanel t={t} wallet={wallet} onConnect={onConnect} />
        </div>
      </div>
    </div>
  );
}
function timeAgo(ts) {
  const s = Math.max(0, Math.floor(Date.now()/1000 - ts));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s/60)}m`;
  if (s < 86400) return `${Math.floor(s/3600)}h`;
  return `${Math.floor(s/86400)}d`;
}
function TradesFeed({ tokenId, ticker, unit }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    const load = () => getTrades(tokenId).then(r => { if (alive) { setRows(r || []); setLoading(false); } })
      .catch(() => { if (alive) setLoading(false); });
    load();
    const iv = setInterval(load, 12000);
    return () => { alive = false; clearInterval(iv); };
  }, [tokenId]);
  return (
    <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16, padding: 22, marginTop: 20 }}>
      <div style={{ fontSize: 12, color: C.ash, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 14 }}>Latest transactions</div>
      {loading ? (
        <div style={{ fontSize: 13, color: C.ashDim }}>Loading…</div>
      ) : rows.length === 0 ? (
        <div style={{ fontSize: 13, color: C.ashDim }}>No trades yet. Be the first.</div>
      ) : (
        <div style={{ display: "grid", gap: 2 }}>
          <div style={{ display: "grid", gridTemplateColumns: "64px 1fr 1fr 90px 60px", gap: 12, fontSize: 10.5, color: C.ashDim, textTransform: "uppercase", letterSpacing: "0.05em", paddingBottom: 8, borderBottom: `1px solid ${C.line}` }}>
            <span>Side</span><span>Price</span><span>KAS</span><span>{ticker || "Token"}</span><span style={{ textAlign: "right" }}>Time</span>
          </div>
          {rows.slice(0, 30).map((r, i) => (
            <div key={i} style={{ display: "grid", gridTemplateColumns: "64px 1fr 1fr 90px 60px", gap: 12, alignItems: "center", fontSize: 12.5, fontFamily: "'JetBrains Mono',monospace", padding: "7px 0", borderBottom: `1px solid ${C.line}22` }}>
              <span style={{ color: r.side === "sell" ? C.amber : C.jade, fontWeight: 700, textTransform: "uppercase", fontSize: 11 }}>{r.side}</span>
              <span style={{ color: C.bone }}>{fmtPrice(r.price, unit)}</span>
              <span style={{ color: C.ash }}>{kas(r.kas)}</span>
              <span style={{ color: C.ash }}>{Number(r.token).toLocaleString("en-US",{maximumFractionDigits:0})}</span>
              <span style={{ textAlign: "right", color: C.ashDim }}>{r.txid ? <Tx hash={r.txid} label={timeAgo(r.ts)} /> : timeAgo(r.ts)}</span>
            </div>
          ))}
        </div>
      )}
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


/* map API TokenView (snake_case, from the indexer) -> UI token shape */
function fromApi(v) {
  return {
    id: v.id, name: v.name || "Unnamed", ticker: v.ticker || "",
    desc: (v.descriptor && v.descriptor.desc) || "On-chain token on KForge.",
    image: v.image || "",
    x: (v.descriptor && v.descriptor.x) || "",
    tg: (v.descriptor && v.descriptor.tg) || "",
    web: (v.descriptor && v.descriptor.web) || "",
    creatorWallet: (v.descriptor && v.descriptor.creator_wallet) || "",
    rungCovId: v.rung_cov_id, launchTxid: v.launch_txid,
    phase: v.phase, sold: v.sold, curveSupply: v.curve_supply, poolReserve: Math.round(v.pool_reserve / 1e6),
    accumulated: v.accumulated, poolKas: v.pool_kas, poolTok: Math.round(v.pool_tok / 1e6), burned: Math.round(v.burned / 1e6),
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
  const [tokens, setTokens] = useState([]);
  const [loadingTokens, setLoadingTokens] = useState(true);
  useEffect(() => {
    // always fetch live tokens from the API; no mock fallback
    if (!hasApi()) { setLoadingTokens(false); return; }
    let cancelled = false;
    const load = () => getTokens()
      .then((rows) => { if (!cancelled && Array.isArray(rows)) setTokens(rows.map(fromApi)); })
      .catch((e) => console.warn("tokens fetch failed:", e))
      .finally(() => { if (!cancelled) setLoadingTokens(false); });
    load();
    const iv = setInterval(load, 15000);  // refresh every 15s (live prices/new launches)
    return () => { cancelled = true; clearInterval(iv); };
  }, []);

  const [walletErr, setWalletErr] = useState("");
  const connect = async () => {
    setWalletErr("");
    if (!window.kasware) {
      setWalletErr("Kasware wallet not found. Install the Kasware extension to continue.");
      window.open("https://www.kasware.xyz/", "_blank");
      return;
    }
    try {
      const accounts = await window.kasware.requestAccounts();
      if (accounts && accounts[0]) {
        // ensure testnet-10
        try { const net = await window.kasware.getNetwork(); if (net && !String(net).includes("testnet")) { await window.kasware.switchNetwork("kaspa_testnet_10"); } } catch {}
        setWallet(accounts[0]);
      } else {
        setWalletErr("No account returned by Kasware.");
      }
    } catch (e) {
      setWalletErr(`Wallet connection failed: ${e.message || e}`);
    }
  };
  const open = (t) => { setActive(t); setView("token"); window.scrollTo(0, 0); };

  const shown = tokens.filter((t) =>
    filter === "all" ? true : filter === "curve" ? t.phase !== "Graduated" : t.phase === "Graduated");

  return (
    <div style={{ minHeight: "100vh", background: C.base, color: C.bone,
      fontFamily: "'Inter',system-ui,sans-serif" }}>
      {walletErr && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 1000,
          background: C.amberDeep, color: C.base, padding: "10px 16px", textAlign: "center",
          fontSize: 14, fontWeight: 600 }}
          onClick={() => setWalletErr("")}>
          {walletErr} <span style={{ opacity: 0.7, marginLeft: 8, cursor: "pointer" }}>✕</span>
        </div>
      )}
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
            <h2 style={{ fontSize: 22, fontWeight: 800, color: C.bone, margin: 0 }}>Explore</h2>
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
            {loadingTokens ? (
              <div style={{ padding: 40, textAlign: "center", color: C.ash }}>Loading tokens…</div>
            ) : shown.length === 0 ? (
              <div style={{ padding: 40, textAlign: "center", color: C.ash }}>
                No tokens yet. Be the first to forge one.
              </div>
            ) : (
              shown.map((t) => <TokenCard key={t.id} t={t} onOpen={open} />)
            )}
          </div>
        </div>
      )}

      {view === "token" && active && (
        <TokenDetail t={active} wallet={wallet} onConnect={connect} onBack={() => setView("home")} />
      )}

      {launching && <LaunchModal onClose={() => setLaunching(false)} apiBase={import.meta.env.VITE_API_BASE || ""} wallet={wallet} onConnect={connect}
        onLaunched={(tokenId) => {
          // refetch tokens then open the new one
          getTokens().then((rows) => {
            if (Array.isArray(rows)) {
              const mapped = rows.map(fromApi);
              setTokens(mapped);
              const t = mapped.find((x) => x.rungCovId === tokenId);
              if (t) { setActive(t); setView("token"); }
            }
          }).catch(() => {});
        }} />}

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
