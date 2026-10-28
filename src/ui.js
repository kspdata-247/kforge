/* ============================================================================
   KForge — shared palette, formatters, curve math.

   UNITS POLICY (important):
   - The COVENANT counts in "steps". One step = 1,000,000 real tokens.
     The API's `sold`, `curve_supply` and the `qty` field on every endpoint are
     all in STEPS. That is an on-chain implementation detail.
   - The UI NEVER shows steps. Everything the user sees is real tokens.
     Convert at the boundary with toSteps() / toTokens() and nowhere else.
============================================================================ */

export const C = {
  base: "#0D1311", panel: "#111917", panel2: "#0F1614", line: "#1E2A26",
  jade: "#00CF9B", jadeLight: "#00D4A0", jadeDeep: "#00BC8B", jadeDim: "#0B3027",
  amber: "#FFAE4F", amberLight: "#FFB958", amberDeep: "#FFA345", amberDim: "#3A2A12",
  bone: "#E8E4D8", ash: "#7C8783", ashDim: "#4A544F",
  red: "#FF6B6B", redDim: "#3A1A1A",
};

export const MONO = "'JetBrains Mono',monospace";
export const SOMPI = 1e8;
export const TOKENS_PER_STEP = 1_000_000;   // covenant granularity
export const TOTAL_SUPPLY = 1_000_000_000;  // 1B fixed for every KForge token
// Kaspa explorer for the network this build targets (VITE_NETWORK=mainnet, otherwise testnet-10)
const EXPLORER_BASE = import.meta.env.VITE_NETWORK === "mainnet" ? "https://explorer.kaspa.org" : "https://explorer-tn10.kaspa.org";
export const EXPLORER_TX = `${EXPLORER_BASE}/txs/`;
export const EXPLORER_ADDR = `${EXPLORER_BASE}/addresses/`;

/* ---- step <-> token conversion (the ONLY place this happens) ---- */
export const toTokens = (steps) => (steps || 0) * TOKENS_PER_STEP;
export const toSteps = (tokens) => Math.floor((tokens || 0) / TOKENS_PER_STEP);

/* ---- number formatting ---- */
export function fmtTokens(n) {
  n = n || 0;
  if (n >= 1e9) return `${trim(n / 1e9)}B`;
  if (n >= 1e6) return `${trim(n / 1e6)}M`;
  if (n >= 1e3) return `${trim(n / 1e3)}K`;
  return n.toLocaleString("en-US");
}
function trim(x) {
  return x.toLocaleString("en-US", { maximumFractionDigits: x < 10 ? 2 : 1 });
}
export const fmtFull = (n) => (n || 0).toLocaleString("en-US");

/** subscript-zero notation for tiny numbers: 0.0000062 -> 0.0₅62 */
function subZero(x) {
  const s = x.toExponential(3);
  const m = s.match(/^(\d\.\d+)e-(\d+)$/);
  if (!m) return x.toPrecision(3);
  const digits = m[1].replace(".", "");
  const zeros = parseInt(m[2], 10) - 1;
  const subs = "\u2080\u2081\u2082\u2083\u2084\u2085\u2086\u2087\u2088\u2089";
  const sub = String(zeros).split("").map((d) => subs[+d]).join("");
  return `0.0${sub}${digits.slice(0, 3)}`;
}

/** KAS amount from sompi */
export function fmtKas(sompi, digits = 4) {
  const k = (sompi || 0) / SOMPI;
  if (k === 0) return "0";
  if (Math.abs(k) >= 0.0001) return k.toLocaleString("en-US", { maximumFractionDigits: digits });
  return subZero(k);
}
/** per-token price (sompi per single token) rendered in KAS */
export function fmtPricePerToken(sompiPerToken) {
  const k = (sompiPerToken || 0) / SOMPI;
  if (k === 0) return "0";
  if (k >= 0.001) return k.toLocaleString("en-US", { maximumFractionDigits: 8 });
  return subZero(k);
}

export const shortHash = (h) => (h ? h.slice(0, 8) + "…" + h.slice(-6) : "");
export const shortAddr = (a) => (a ? a.slice(0, 12) + "…" + a.slice(-6) : "");

export function timeAgo(ts) {
  if (!ts) return "—";
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

/* ============================ curve math =================================
   Mirrors saleshard_prod.sil exactly. All in STEPS and SOMPI.
   cost = qty*base + slope*(sold*qty + qty(qty-1)/2)
========================================================================== */
export function curveCost(base, slope, sold, qtySteps) {
  return qtySteps * base + slope * (sold * qtySteps + (qtySteps * (qtySteps - 1)) / 2);
}
export function curveRefund(base, slope, sold, qtySteps) {
  const s = sold - qtySteps;
  return qtySteps * base + slope * (s * qtySteps + (qtySteps * (qtySteps - 1)) / 2);
}
/** spot price per SINGLE token, in sompi */
export function spotPricePerToken(t) {
  if (!t) return 0;
  if (t.phase === "Graduated") return poolPricePerToken(t);
  return (t.base + t.slope * t.sold) / TOKENS_PER_STEP;
}
export function poolPricePerToken(t) {
  if (!t || !t.poolTok) return 0;
  return t.poolKas / t.poolTok;
}
/** fully-diluted market cap in sompi */
export function marketCap(t) {
  return spotPricePerToken(t) * TOTAL_SUPPLY;
}
export function progress(t) {
  if (!t || !t.curveSupply) return 0;
  if (t.phase === "Graduated") return 1;
  return Math.min(1, t.sold / t.curveSupply);
}

/* ---- buy/sell quote, all inputs and outputs in real tokens ---- */
export function quoteBuy(t, tokensIn) {
  const qty = toSteps(tokensIn);
  if (!qty) return null;
  const remaining = t.curveSupply - t.sold;
  if (qty > remaining)
    return { error: `Only ${fmtTokens(toTokens(remaining))} left on the curve` };
  const cost = curveCost(t.base, t.slope, t.sold, qty);
  const fee = Math.floor((cost * t.feeBps) / 10000);
  const burnSteps = Math.floor(qty / 100);
  return {
    qty,
    cost,
    fee,
    total: cost,
    youReceive: toTokens(qty - burnSteps),
    burned: toTokens(burnSteps),
    avgPrice: cost / toTokens(qty),
  };
}
export function quoteSell(t, tokensIn, heldTokens) {
  const qty = toSteps(tokensIn);
  if (!qty) return null;
  if (qty > t.sold) return { error: `Only ${fmtTokens(toTokens(t.sold))} sold on the curve` };
  if (heldTokens != null && tokensIn > heldTokens)
    return { error: `You only hold ${fmtTokens(heldTokens)}` };
  const refund = curveRefund(t.base, t.slope, t.sold, qty);
  const released = refund - Math.floor((refund * t.feeBps) / 10000);
  const fee = Math.floor((released * t.feeBps) / 10000);
  return { qty, refund, released, fee, youReceive: released - fee, youSell: toTokens(qty) };
}
/** constant-product pool swap, KAS in -> tokens out */
export function quoteSwap(t, kasInSompi, slippagePct) {
  if (!kasInSompi || !t.poolKas || !t.poolTok) return null;
  const k = t.poolKas * t.poolTok;
  const feeBps = 100; // 1% pool fee, split 50/50 protocol/creator — must match POOL_FEE_BPS in kforge.rs
  const fee = Math.floor((kasInSompi * feeBps) / 10000);
  const inAfterFee = kasInSompi - fee;
  const newKas = t.poolKas + inAfterFee;
  let newTok = Math.floor(k / newKas);
  if (newKas * newTok < k) newTok += 1;
  const out = t.poolTok - newTok;
  const before = t.poolKas / t.poolTok;
  const after = newKas / newTok;
  return {
    kasIn: kasInSompi,
    fee,
    youReceive: out,
    minReceived: Math.floor(out * (1 - (slippagePct || 1) / 100)),
    priceImpact: before > 0 ? (after / before - 1) * 100 : 0,
  };
}


/* ============================== USD display ==============================
   The KAS/USD rate is fetched client-side from CoinGecko. When it is
   unavailable the USD line is hidden entirely — never a guessed number.
========================================================================== */
export function fmtUsd(sompi, rate) {
  if (!rate || !sompi) return null;
  const usd = (sompi / SOMPI) * rate;
  if (usd === 0) return null;
  if (usd >= 1000) return `$${usd.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  if (usd >= 1) return `$${usd.toFixed(2)}`;
  if (usd >= 0.0001) return `$${usd.toFixed(6)}`;
  return `$${usd.toExponential(3)}`;
}
/** USD for a per-token price given in sompi per single token */
export function fmtUsdPrice(sompiPerToken, rate) {
  return fmtUsd(sompiPerToken, rate);
}

/** pool swap, tokens in -> KAS out (direction=1) */
export function quoteSwapSell(t, tokensIn, slippagePct, heldTokens) {
  if (!tokensIn || !t.poolKas || !t.poolTok) return null;
  if (heldTokens != null && tokensIn > heldTokens)
    return { error: `You only hold ${fmtTokens(heldTokens)}` };
  const k = t.poolKas * t.poolTok;
  const newTok = t.poolTok + tokensIn;
  let newKas = Math.ceil(k / newTok);
  const kasRemoved = t.poolKas - newKas;
  if (kasRemoved <= 0) return { error: "Amount too small" };
  const fee = Math.floor((kasRemoved * 100) / 10000);
  const out = kasRemoved - fee;
  // Below a certain size the constant product rounds the payout to nothing and the
  // builder refuses. Catch it here so the panel says so instead of surfacing a 500.
  if (out <= 0) return { error: "Too small to sell against this pool" };
  const before = t.poolKas / t.poolTok;
  const after = newKas / newTok;
  return {
    tokensIn, fee, youReceive: out,
    minReceived: Math.floor(out * (1 - (slippagePct || 1) / 100)),
    priceImpact: before > 0 ? (after / before - 1) * 100 : 0,
  };
}
