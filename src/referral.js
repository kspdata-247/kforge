/**
 * Referral capture.
 *
 * A promoter's link is `#/token/<id>?ref=<wallet>`. The ref has to survive the visitor
 * wandering off and coming back, so it is stored rather than held in memory — but keyed
 * by token, because a link for one token must never credit a trade on another.
 *
 * Nothing here decides whether a referral counts. The API checks the wallet against the
 * creator's approved list and discards anything else, since this value comes from a URL
 * and anyone can put anything in it.
 */

const KEY = "kforge_ref";
const TTL_DAYS = 30;

function readStore() {
  try {
    const raw = document.cookie.split("; ").find((c) => c.startsWith(`${KEY}=`));
    if (!raw) return {};
    return JSON.parse(decodeURIComponent(raw.slice(KEY.length + 1)));
  } catch { return {}; }
}

function writeStore(obj) {
  try {
    const v = encodeURIComponent(JSON.stringify(obj));
    const exp = new Date(Date.now() + TTL_DAYS * 86400000).toUTCString();
    document.cookie = `${KEY}=${v}; expires=${exp}; path=/; SameSite=Lax`;
  } catch { /* cookies disabled: referrals simply do not stick */ }
}

/** Pull `?ref=` out of the hash and remember it for this token. */
export function captureRef(hash) {
  const q = (hash || "").indexOf("?");
  if (q < 0) return;
  const params = new URLSearchParams(hash.slice(q + 1));
  const ref = params.get("ref");
  if (!ref) return;

  // the token this link points at
  const path = hash.slice(0, q).replace(/^#\/?/, "");
  const [kind, id] = path.split("/");
  if (kind !== "token" || !id) return;

  const store = readStore();
  // first link wins: someone who arrives through one promoter should not be reassigned
  // to another by a later link
  if (store[id]) return;
  store[id] = { ref, at: Date.now() };
  writeStore(store);
}

/** The referrer to send with a trade on this token, if any. */
export function refFor(tokenId) {
  if (!tokenId) return "";
  const e = readStore()[tokenId];
  if (!e) return "";
  if (Date.now() - e.at > TTL_DAYS * 86400000) return "";
  return e.ref || "";
}

/**
 * Where shareable links should point.
 *
 * Not window.location.origin: a link copied from a Vercel preview would carry that
 * preview's hostname, and previews die with their branch — leaving a promoter holding a
 * link that silently stops working. Production sets this; previews fall back to their
 * own origin so the flow can still be tested.
 */
export const PUBLIC_ORIGIN =
  import.meta.env.VITE_PUBLIC_ORIGIN || window.location.origin;

/** A promoter's shareable link for a token. */
export function refLink(tokenId, wallet) {
  return `${PUBLIC_ORIGIN}/#/token/${tokenId}?ref=${encodeURIComponent(wallet)}`;
}
