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
/* imported-token pools (pool7); empty where the API doesn't offer them */
export async function getImported() {
  if (!BASE) return [];
  try { const r = await fetch(`${BASE}/v6/pool7`); return r.ok ? r.json() : []; } catch { return []; }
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
