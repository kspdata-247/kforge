import { refFor } from "./referral";
// KForge API client. Set VITE_API_BASE in Vercel env (e.g. https://api.kforge.xyz).
const BASE = import.meta.env.VITE_API_BASE || "";
export const API_BASE = BASE;
export const hasApi = () => !!BASE;

const LOT = 1_000_000;

async function getJson(path, label) {
  const r = await fetch(`${BASE}${path}`);
  if (!r.ok) throw new Error(`${label} ${r.status}`);
  return r.json();
}

/* POST to the API; errors carry the server's message (it explains what went wrong). */
export async function v6Post(path, body) {
  const r = await fetch(`${BASE}${path}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const text = await r.text();
  let j = null;
  try { j = JSON.parse(text); } catch { /* plain-text error */ }
  if (!r.ok) { const e = new Error((j && (j.error || j.message)) || text || `${path} ${r.status}`); e.status = r.status; throw e; }
  return j;
}

/* ── reading: tokens, trades, candles, stats, holdings ─────────────────────────── */
export async function getTokens() {
  if (!BASE) return null; // no API configured -> caller uses mock
  return getJson("/v6/tokens", "tokens");
}
export async function getToken(id) {
  if (!BASE) return null;
  return getJson(`/v6/tokens/${id}`, "token");
}
export async function getCandles(id, tf = "1h") {
  if (!BASE) return null;
  return getJson(`/v6/tokens/${id}/candles?tf=${tf}`, "candles");
}
/* Trades newest first, in the shape the screens use: price in sompi per million tokens. */
export async function getTrades(id) {
  if (!BASE) return null;
  const rows = await getJson(`/v6/tokens/${id}/trades`, "trades");
  return (rows || []).map((t) => ({ ts: t.ts, side: t.side, phase: t.phase, price: t.price, kas: t.kas, token: t.tokens, txid: t.txid }));
}
/* Activity over a window ("1h", "24h", "1d", "7d"), computed from the trade history. */
export async function getStats(id, tf = "1d") {
  if (!BASE) return null;
  const secs = { "1h": 3600, "4h": 14400, "24h": 86400, "1d": 86400, "7d": 604800 }[tf] || 86400;
  const trades = await getTrades(id);
  const since = Math.floor(Date.now() / 1000) - secs;
  const win = trades.filter((t) => t.ts >= since);
  const buys = win.filter((t) => t.side === "buy"), sells = win.filter((t) => t.side === "sell");
  const sum = (a) => a.reduce((s, t) => s + (t.kas || 0), 0);
  const oldest = win[win.length - 1], newest = win[0];
  return {
    volume: sum(win), buys: buys.length, sells: sells.length, buy_vol: sum(buys), sell_vol: sum(sells),
    buyers: 0, sellers: 0,
    price_change: oldest && newest && oldest.price > 0 ? (newest.price / oldest.price - 1) * 100 : 0,
  };
}
/* A wallet's balance of one token: the total, and the largest single holding (what one sell can use). */
export async function getHoldings(tokenId, wallet) {
  const h = await getJson(`/v6/holdings/${wallet}`, "holdings");
  const row = (h.holdings || []).find((x) => x.rungCovId === tokenId || x.tokenCovId === tokenId);
  const utxos = row ? row.utxos || [] : [];
  return { tokenId, wallet, balanceRaw: row ? row.amount : 0, poolRaw: utxos.reduce((m, u) => Math.max(m, u.amount), 0), utxos };
}
export async function getWalletHoldings(wallet) {
  return getJson(`/v6/holdings/${wallet}`, "holdings");
}
export async function getHolders(id) {
  return getJson(`/v6/tokens/${id}/holders`, "holders");
}
export const lotsOf = (tokens) => Math.floor((tokens || 0) / LOT);

/* ── legacy trading calls: kept only until the trading panel moves to signed trades ── */
async function legacyPost(path, body, label) {
  const r = await fetch(`${BASE}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${label} ${r.status}`);
  return r.json();
}
export const sellPskt = (b) => legacyPost("/sell/pskt", b, "sell/pskt");
export const buyPskt = (b) => legacyPost("/buy/pskt", b, "buy/pskt");
export const buyDeposit = (b) => legacyPost("/buy/deposit", b, "buy/deposit");
export const buyExecute = (b) => legacyPost("/buy/execute", { ...b, ref: refFor(b.tokenId) }, "buy/execute");
export const sellExecute = (b) => legacyPost("/sell/execute", { ...b, ref: refFor(b.tokenId) }, "sell/execute");
export const flDeposit = (b) => legacyPost("/fairlaunch/deposit", b, "fairlaunch/deposit");
export const flStatus = (tokenId) => getJson(`/fairlaunch/status/${tokenId}`, "fairlaunch/status");
export const reclaim = (b) => legacyPost("/reclaim", b, "reclaim");
export const sellDeposit = (b) => legacyPost("/sell/deposit", b, "sell/deposit");
export const submitSigned = (path, b) => legacyPost(path, { ...b, ref: refFor(b.tokenId) }, "submit");
export const graduate = (tokenId) => legacyPost(`/graduate/${tokenId}`, {}, "graduate");
export const swapDeposit = (b) => legacyPost("/swap/deposit", b, "swap/deposit");
export const swapExecute = (b) => legacyPost("/swap/execute", { ...b, ref: refFor(b.tokenId) }, "swap/execute");
export const swapSellDeposit = (b) => legacyPost("/swap/sell/deposit", b, "swap/sell/deposit");
export const swapSellExecute = (b) => legacyPost("/swap/sell/execute", { ...b, ref: refFor(b.tokenId) }, "swap/sell/execute");
export const consolidate = (b) => legacyPost("/consolidate", b, "consolidate");
