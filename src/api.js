// KForge API client. Set VITE_API_BASE in Vercel env (e.g. https://api.kforge.xyz).
const BASE = import.meta.env.VITE_API_BASE || "";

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
export async function buyPskt(body) {
  const r = await fetch(`${BASE}/buy/pskt`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`buy/pskt ${r.status}`);
  return r.json();
}
export async function submitSigned(path, signedPskt) {
  const r = await fetch(`${BASE}${path}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ signedPskt }),
  });
  if (!r.ok) throw new Error(`submit ${r.status}`);
  return r.json();
}
export const hasApi = () => !!BASE;
