import { sendKaspa, signMessage } from "../wallet.js";
import React, { useEffect, useState, useCallback } from "react";
import { C, MONO, fmtKas } from "../ui";
import { refLink } from "../referral";

const API = import.meta.env.VITE_API_BASE || (import.meta.env.VITE_NETWORK === "mainnet" ? "https://api.kforge.xyz" : "https://api-test.kforge.xyz");

/**
 * MUST match referrers_set in api.rs byte for byte.
 *
 * The rate is inside the signed message alongside the list: without it, a signature
 * approving a set of promoters at 5% could be replayed to approve the same set at 50%.
 */
const refMessage = (token, ratePct, wallets) =>
  `kforge:referrers:${token}:${ratePct}:${wallets.join(",")}`;
const paidMessage = (token, referrer) => `kforge:referrer-paid:${token}:${referrer}`;

/**
 * A creator's referral programme for their token.
 *
 * Promoters must be approved before their links count. That friction is deliberate: the
 * `ref` in a URL is whatever the visitor's browser sends, so an open scheme would let
 * anyone credit themselves on their own trades and the numbers would mean nothing.
 *
 * Nothing is paid automatically. The creator keeps their fee share and settles with
 * promoters directly, which is why the panel shows what is owed rather than a balance.
 */
export default function ReferralPanel({ t, wallet }) {
  const [data, setData] = useState(null);
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState("");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");

  const isCreator = wallet && t.creatorWallet && wallet === t.creatorWallet;

  const load = useCallback(() => {
    fetch(`${API}/v6/referrers/${t.rungCovId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setData(d))
      .catch(() => {});
  }, [t.rungCovId]);

  useEffect(() => { load(); }, [load]);

  const rows = data?.referrers || [];
  const rate = data?.ratePct || 0;

  // Marking paid moves a line under what is currently owed. Lifetime earnings stay
  // visible: a creator needs to see a promoter has brought 500 KAS over time even when
  // nothing is outstanding right now.
  const markPaid = async (referrer) => {
    setBusy(referrer); setErr("");
    try {
      const signature = await signMessage(paidMessage(t.rungCovId, referrer));
      const r = await fetch(`${API}/v6/referrers/paid`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tokenId: t.rungCovId, wallet, referrer, signature }),
      });
      if (!r.ok) throw new Error((await r.text()) || `HTTP ${r.status}`);
      load();
    } catch (e) { setErr(String(e.message || e)); }
    finally { setBusy(""); }
  };

  const copyText = (text, key) => {
    navigator.clipboard?.writeText(text).then(
      () => { setCopied(key); setTimeout(() => setCopied(""), 2000); },
      () => {}
    );
  };

  const copy = (w) => {
    navigator.clipboard?.writeText(refLink(t.rungCovId, w)).then(
      () => { setCopied(w); setTimeout(() => setCopied(""), 2000); },
      () => {}
    );
  };

  // The creator only. Who they pay to promote their token is their arrangement,
  // and publishing it serves nobody.
  if (!isCreator) return null;

  return (
    <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16,
      padding: 18, marginTop: 16 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between",
        gap: 12, flexWrap: "wrap", marginBottom: rows.length ? 14 : 0 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: C.bone }}>Referrals</div>
        {isCreator && !editing && (
          <button onClick={() => setEditing(true)} style={linkBtn}>
            {rows.length ? "Manage" : "Set up"}
          </button>
        )}
      </div>

      {/* mark-paid failures would otherwise be silent, and a creator would think a
          payment was recorded when it was not */}
      {err && <div style={{ color: C.red, fontSize: 12.5, marginBottom: 10 }}>{err}</div>}

      {editing ? (
        <SetupForm t={t} wallet={wallet} current={rows} currentRate={rate}
          onDone={() => { setEditing(false); load(); }}
          onCancel={() => setEditing(false)} />
      ) : rows.length === 0 ? (
        <p style={{ fontSize: 13, color: C.ash, lineHeight: 1.6, margin: "10px 0 0",
          maxWidth: "70ch" }}>
          Approve people to promote your token and share of your fee income with them.
          They get a link; KForge tracks what each one brings in. You pay them yourself.
        </p>
      ) : (
        <>
          <div style={{ fontSize: 12.5, color: C.ash, marginBottom: 12 }}>
            Paying <span style={{ color: C.amber, fontFamily: MONO }}>{rate}%</span> of
            your fee income to whoever brought the trade.
          </div>

          <div style={{ border: `1px solid ${C.line}`, borderRadius: 11, overflow: "hidden" }}>
            {rows.map((r, i) => (
              <div key={r.wallet} style={{ display: "flex", alignItems: "center", gap: 10,
                padding: "10px 13px", flexWrap: "wrap",
                borderTop: i === 0 ? "none" : `1px solid ${C.line}` }}>
                <span style={{ flex: 1, minWidth: 200 }}>
                  {r.label && (
                    <span style={{ display: "block", fontSize: 13, color: C.bone,
                      fontWeight: 600 }}>{r.label}</span>
                  )}
                  {/* the full address: the creator has to paste this into a wallet */}
                  <span style={{ display: "block", fontSize: 11, fontFamily: MONO,
                    color: C.ashDim, wordBreak: "break-all", lineHeight: 1.5 }}>
                    {r.wallet}
                  </span>
                  <span style={{ display: "flex", gap: 12, marginTop: 4 }}>
                    <button onClick={() => copyText(r.wallet, `a${r.wallet}`)} style={{ ...linkBtn,
                      color: copied === `a${r.wallet}` ? C.jade : C.ash, fontSize: 11.5 }}>
                      {copied === `a${r.wallet}` ? "Copied" : "Copy address"}
                    </button>
                    <button onClick={() => copy(r.wallet)} style={{ ...linkBtn,
                      color: copied === r.wallet ? C.jade : C.ash, fontSize: 11.5 }}>
                      {copied === r.wallet ? "Copied" : "Copy link"}
                    </button>
                  </span>
                </span>
                <Cell label="Brought" value={`${fmtKas(r.volumeKas, 0)} KAS`} />
                <Cell label="Earned" value={`${fmtKas(r.earnedKas, 2)} KAS`} />
                <Cell label="Owed now" value={`${fmtKas(r.owedKas, 2)} KAS`} accent />
                {r.owedKas > 0 && (
                  <button onClick={() => markPaid(r.wallet)} disabled={busy === r.wallet}
                    style={{ background: "none", border: `1px solid ${C.line}`,
                      borderRadius: 8, padding: "6px 12px", color: C.bone, fontSize: 12,
                      cursor: "pointer", fontFamily: "inherit" }}>
                    {busy === r.wallet ? "…" : "Mark paid"}
                  </button>
                )}
              </div>
            ))}
          </div>

          <p style={{ fontSize: 11.5, color: C.ashDim, marginTop: 12, lineHeight: 1.55 }}>
            Owed is {rate}% of the creator fees these trades earned, at the rate set when
            you look. KForge records what each promoter brought and nothing more: it does
            not hold or pay anything.
          </p>
        </>
      )}
    </div>
  );
}

function SetupForm({ t, wallet, current, currentRate, onDone, onCancel }) {
  const [rate, setRate] = useState(currentRate || 20);
  const [list, setList] = useState(
    current.length ? current.map((r) => ({ wallet: r.wallet, label: r.label || "" }))
                   : [{ wallet: "", label: "" }]
  );
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const setRow = (i, patch) =>
    setList(list.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const addRow = () => setList([...list, { wallet: "", label: "" }]);
  const removeRow = (i) => {
    const next = list.filter((_, j) => j !== i);
    setList(next.length ? next : [{ wallet: "", label: "" }]);
  };

  const submit = async () => {
    setErr("");
    const clean = list
      .map((x) => ({ wallet: x.wallet.trim(), label: x.label.trim() }))
      .filter((x) => x.wallet);
    if (clean.some((x) => !x.wallet.startsWith("kaspa"))) {
      setErr("Every entry needs a valid Kaspa address."); return;
    }
    const seen = new Set();
    if (clean.some((x) => seen.size === seen.add(x.wallet).size)) {
      setErr("The same address appears twice."); return;
    }
    const r0 = Math.max(0, Math.min(100, Number(rate) || 0));

    setBusy(true);
    try {
      const msg = refMessage(t.rungCovId, r0, clean.map((x) => x.wallet));
      const signature = await signMessage(msg);
      const r = await fetch(`${API}/v6/referrers`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tokenId: t.rungCovId, wallet, referrers: clean,
                               ratePct: r0, signature }),
      });
      if (!r.ok) throw new Error((await r.text()) || `HTTP ${r.status}`);
      onDone();
    } catch (e) { setErr(String(e.message || e)); }
    finally { setBusy(false); }
  };

  return (
    <div style={{ display: "grid", gap: 12, marginTop: 6 }}>
      <label style={{ display: "block", maxWidth: 220 }}>
        <span style={lblText}>Share of your fee income</span>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input type="number" min={0} max={100} value={rate}
            onChange={(e) => setRate(e.target.value)} style={{ ...inp, width: 90 }} />
          <span style={{ fontSize: 13.5, color: C.ash }}>%</span>
        </div>
      </label>

      <div>
        <span style={lblText}>Approved promoters</span>
        <div style={{ display: "grid", gap: 7 }}>
          {list.map((row, i) => (
            <div key={i} style={{ display: "flex", gap: 7, alignItems: "center",
              flexWrap: "wrap" }}>
              <input value={row.wallet} onChange={(e) => setRow(i, { wallet: e.target.value })}
                placeholder={(import.meta.env.VITE_NETWORK === "mainnet" ? "kaspa" : "kaspatest") + ":…"} style={{ ...inp, flex: 2, minWidth: 200 }} />
              <input value={row.label} onChange={(e) => setRow(i, { label: e.target.value })}
                maxLength={40} placeholder="who is this?"
                style={{ ...inp, flex: 1, minWidth: 120 }} />
              {list.length > 1 && (
                <button onClick={() => removeRow(i)} style={{ ...linkBtn, color: C.red }}>
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
        <button onClick={addRow} style={{ ...linkBtn, color: C.jade, marginTop: 8 }}>
          Add another
        </button>
      </div>

      {err && <div style={{ color: C.red, fontSize: 12.5 }}>{err}</div>}

      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <button onClick={submit} disabled={busy} style={{
          background: `linear-gradient(180deg,${C.jadeLight},${C.jadeDeep})`, color: C.base, border: "none", borderRadius: 9,
          padding: "10px 18px", fontSize: 13.5, fontWeight: 700,
          cursor: busy ? "default" : "pointer", opacity: busy ? 0.6 : 1,
        }}>{busy ? "Signing…" : "Sign and save"}</button>
        <button onClick={onCancel} style={linkBtn}>Cancel</button>
      </div>

      <p style={{ fontSize: 11.5, color: C.ashDim, lineHeight: 1.55, margin: 0 }}>
        Only these addresses can be credited. A link with anyone else's address in it
        records nothing, which is what stops people crediting themselves. Removing
        someone stops future credit but keeps what they already brought.
      </p>
    </div>
  );
}

function Cell({ label, value, accent }) {
  return (
    <span style={{ minWidth: 92, textAlign: "right" }}>
      <span style={{ display: "block", fontSize: 10.5, color: C.ashDim }}>{label}</span>
      <span style={{ fontSize: 12.5, fontFamily: MONO, color: accent ? C.amber : C.bone }}>
        {value}
      </span>
    </span>
  );
}

const linkBtn = { background: "none", border: "none", padding: 0, cursor: "pointer",
                  color: C.ash, fontSize: 12.5 };
const lblText = { display: "block", fontSize: 11.5, color: C.ash, marginBottom: 5 };
const inp = { background: C.base, border: `1px solid ${C.line}`, borderRadius: 9,
              padding: "9px 11px", color: C.bone, fontSize: 13.5,
              fontFamily: "inherit", outline: "none" };
