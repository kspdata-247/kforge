import { refFor } from "./referral";
// KForge API client. Set VITE_API_BASE in Vercel env (e.g. https://api.kforge.xyz).
const BASE = import.meta.env.VITE_API_BASE || "";
export const API_BASE = BASE;

export async function getTokens() {
  if (!BASE) return null; // no API configured -> caller uses mock
  const r = await fetch(`${BASE}/tokens`);
  if (!r.ok) throw new Error(`tokens ${r.status}`);
  return r.json();
}
export async function getToken(id) {
  if (!BASE) return null;
  const r = await fetch(`${BASE}/tokens/${id}`);
  if (!r.ok) throw new Error(`token ${r.status}`);
  return r.json();
}
export async function sellPskt(body) {
  const r = await fetch(`${BASE}/sell/pskt`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`sell/pskt ${r.status}`);
  return r.json();
}
export async function buyPskt(body) {
  const r = await fetch(`${BASE}/buy/pskt`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`buy/pskt ${r.status}`);
  return r.json();
}
export async function buyDeposit(body) {
  const r = await fetch(`${BASE}/buy/deposit`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`buy/deposit ${r.status}`);
  return r.json();
}
export async function buyExecute(body) {
  const r = await fetch(`${BASE}/buy/execute`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    // every execute carries the referrer for this token, if the visitor arrived through
    // a promoter's link. The API discards it unless the creator approved that wallet.
    body: JSON.stringify({ ...body, ref: refFor(body.tokenId) }),
  });
  if (!r.ok) throw new Error(`buy/execute ${r.status}`);
  return r.json();
}

export async function sellExecute(body) {
  const r = await fetch(`${BASE}/sell/execute`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    // every execute carries the referrer for this token, if the visitor arrived through
    // a promoter's link. The API discards it unless the creator approved that wallet.
    body: JSON.stringify({ ...body, ref: refFor(body.tokenId) }),
  });
  if (!r.ok) throw new Error(`sell/execute ${r.status}`);
  return r.json();
}

export async function flDeposit(body) {
  const r = await fetch(`${BASE}/fairlaunch/deposit`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`fairlaunch/deposit ${r.status}`);
  return r.json();
}

export async function flStatus(tokenId) {
  const r = await fetch(`${BASE}/fairlaunch/status/${tokenId}`);
  if (!r.ok) throw new Error(`fairlaunch/status ${r.status}`);
  return r.json();
}

export async function reclaim(body) {
  const r = await fetch(`${BASE}/reclaim`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`reclaim ${r.status}`);
  return r.json();
}

export async function sellDeposit(body) {
  const r = await fetch(`${BASE}/sell/deposit`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`sell/deposit ${r.status}`);
  return r.json();
}
export async function submitSigned(path, body) {
  const r = await fetch(`${BASE}${path}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    // every execute carries the referrer for this token, if the visitor arrived through
    // a promoter's link. The API discards it unless the creator approved that wallet.
    body: JSON.stringify({ ...body, ref: refFor(body.tokenId) }),
  });
  if (!r.ok) throw new Error(`submit ${r.status}`);
  return r.json();
}
export const hasApi = () => !!BASE;

export async function getCandles(id, tf = "1h") {
  if (!BASE) return null;
  const r = await fetch(`${BASE}/tokens/${id}/candles?tf=${tf}`);
  if (!r.ok) throw new Error(`candles ${r.status}`);
  return r.json();
}
export async function getTrades(id) {
  if (!BASE) return null;
  const r = await fetch(`${BASE}/tokens/${id}/trades`);
  if (!r.ok) throw new Error(`trades ${r.status}`);
  return r.json();
}
export async function getStats(id, tf = "1d") {
  if (!BASE) return null;
  const r = await fetch(`${BASE}/tokens/${id}/stats?tf=${tf}`);
  if (!r.ok) throw new Error(`stats ${r.status}`);
  return r.json();
}

export async function getHoldings(tokenId, wallet) {
  const r = await fetch(`${BASE}/holdings/${tokenId}/${wallet}`);
  if (!r.ok) throw new Error(`holdings ${r.status}`);
  return r.json(); // { tokenId, wallet, balanceRaw }
}

export async function graduate(tokenId) {
  const r = await fetch(`${BASE}/graduate/${tokenId}`, { method: "POST" });
  if (!r.ok) throw new Error(`graduate ${r.status}`);
  return r.json();
}
export async function swapDeposit(body) {
  const r = await fetch(`${BASE}/swap/deposit`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`swap/deposit ${r.status}`);
  return r.json();
}
export async function swapExecute(body) {
  const r = await fetch(`${BASE}/swap/execute`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    // the pool trade paths: these are what a referral link actually leads to
    body: JSON.stringify({ ...body, ref: refFor(body.tokenId) }) });
  if (!r.ok) throw new Error(`swap/execute ${r.status}`);
  return r.json();
}

export async function swapSellDeposit(body) {
  const r = await fetch(`${BASE}/swap/sell/deposit`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`swap/sell/deposit ${r.status}`);
  return r.json();
}
export async function swapSellExecute(body) {
  const r = await fetch(`${BASE}/swap/sell/execute`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    // the pool trade paths: these are what a referral link actually leads to
    body: JSON.stringify({ ...body, ref: refFor(body.tokenId) }) });
  if (!r.ok) throw new Error(`swap/sell/execute ${r.status}`);
  return r.json();
}

export async function consolidate(body) {
  const r = await fetch(`${BASE}/consolidate`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`consolidate ${r.status}`);
  return r.json();
}
