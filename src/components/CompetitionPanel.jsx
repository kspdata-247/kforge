import React, { useEffect, useState, useCallback } from "react";
import { C, MONO, fmtKas } from "../ui";

const API = import.meta.env.VITE_API_BASE || "https://api-test.kforge.xyz";

/**
 * The message the creator signs.
 *
 * MUST match competition_set's format byte for byte or the signature will not verify.
 * It names the token and every term, so a signature captured for one competition cannot
 * be replayed to set different ones. Built in one place here for the same reason the
 * covenant derivations are: two independent constructions of the same string eventually
 * disagree.
 */
const compMessage = (rungCovId, prize, metric, endsAt) =>
  `kforge:competition:${rungCovId}:${prize}:${metric}:${endsAt}`;
const cancelMessage = (rungCovId) => `kforge:cancel-competition:${rungCovId}`;

export default function CompetitionPanel({ t, wallet }) {
  const [data, setData] = useState(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const isCreator = wallet && t.creatorWallet && wallet === t.creatorWallet;

  const load = useCallback(() => {
    fetch(`${API}/competition/${t.rungCovId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setData(d))
      .catch(() => {});
  }, [t.rungCovId]);

  useEffect(() => {
    load();
    const tick = () => { if (!document.hidden) load(); };
    document.addEventListener("visibilitychange", tick);
    const iv = setInterval(tick, 30000);
    return () => { clearInterval(iv); document.removeEventListener("visibilitychange", tick); };
  }, [load]);

  const comp = data?.competition;
  const standings = data?.standings || [];
  const live = comp && comp.endsAt * 1000 > Date.now();

  const cancel = async () => {
    if (!confirm("Cancel this competition? Anyone already taking part will see it end.")) return;
    setBusy(true); setErr("");
    try {
      const signature = await window.kasware.signMessage(cancelMessage(t.rungCovId));
      const r = await fetch(`${API}/competition`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tokenId: t.rungCovId, wallet, prize: "", metric: "volume",
                               endsAt: 0, signature, cancel: true }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      setData(null); load();
    } catch (e) { setErr(String(e.message || e)); }
    finally { setBusy(false); }
  };

  if (!comp && !isCreator) return null;

  return (
    <div style={{ background: C.panel, border: `1px solid ${live ? C.amber : C.line}`,
      borderRadius: 16, padding: 18, marginTop: 16 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between",
        gap: 12, flexWrap: "wrap", marginBottom: comp ? 14 : 0 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: C.bone }}>
          {comp ? "Trading competition" : "Run a competition"}
        </div>
        {isCreator && !editing && (
          <div style={{ display: "flex", gap: 14 }}>
            <button onClick={() => setEditing(true)} style={linkBtn}>
              {comp ? "Replace" : "Set one up"}
            </button>
            {comp && <button onClick={cancel} disabled={busy} style={{ ...linkBtn, color: C.red }}>Cancel</button>}
          </div>
        )}
      </div>

      {err && <div style={{ color: C.red, fontSize: 12.5, marginBottom: 10 }}>{err}</div>}

      {editing ? (
        <SetupForm t={t} wallet={wallet}
          onDone={() => { setEditing(false); load(); }}
          onCancel={() => setEditing(false)} />
      ) : comp ? (
        <>
          <div style={{ display: "flex", gap: 22, flexWrap: "wrap", marginBottom: 14 }}>
            <Field label="Prize" value={comp.prize} accent />
            <Field label="Scored on" value={comp.metric === "volume" ? "Volume traded" : "Number of trades"} />
            <Field label={live ? "Ends" : "Ended"} value={new Date(comp.endsAt * 1000).toLocaleString()} />
          </div>

          {comp.note && (
            <p style={{ fontSize: 13, color: C.ash, lineHeight: 1.6, margin: "0 0 14px",
              maxWidth: "72ch" }}>{comp.note}</p>
          )}

          {standings.length === 0 ? (
            <div style={{ fontSize: 13, color: C.ashDim, padding: "8px 0" }}>
              No trades in the window yet.
            </div>
          ) : (
            <div style={{ border: `1px solid ${C.line}`, borderRadius: 11, overflow: "hidden" }}>
              {standings.map((s, i) => (
                <div key={s.wallet} style={{ display: "flex", alignItems: "center", gap: 12,
                  padding: "9px 13px", borderTop: i === 0 ? "none" : `1px solid ${C.line}`,
                  background: s.wallet === wallet ? "rgba(0,207,155,.05)" : "transparent" }}>
                  <span style={{ minWidth: 22, fontSize: 12.5, fontFamily: MONO,
                    color: i < 3 ? C.amber : C.ashDim }}>{i + 1}</span>
                  <span style={{ flex: 1, fontSize: 12.5, fontFamily: MONO, color: C.bone }}>
                    {s.wallet.slice(0, 16)}…{s.wallet.slice(-6)}
                    {s.wallet === wallet && <span style={{ color: C.jade }}> (you)</span>}
                  </span>
                  <span style={{ fontSize: 12.5, fontFamily: MONO, color: C.bone }}>
                    {comp.metric === "volume" ? `${fmtKas(s.volumeKas, 0)} KAS` : `${s.trades} trades`}
                  </span>
                </div>
              ))}
            </div>
          )}

          <p style={{ fontSize: 11.5, color: C.ashDim, marginTop: 12, lineHeight: 1.55 }}>
            This competition is run by the token's creator, who pays the prize directly.
            KForge shows the standings and nothing else: it does not hold the prize and
            cannot guarantee payment.
          </p>
        </>
      ) : (
        <p style={{ fontSize: 13, color: C.ash, lineHeight: 1.6, margin: "10px 0 0", maxWidth: "70ch" }}>
          Offer a prize to whoever trades the most of your token in a window you choose.
          KForge tracks the standings; you pay the winner yourself.
        </p>
      )}
    </div>
  );
}

function SetupForm({ t, wallet, onDone, onCancel }) {
  const [prize, setPrize] = useState("");
  const [metric, setMetric] = useState("volume");
  const [days, setDays] = useState(7);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async () => {
    setErr("");
    if (!prize.trim()) { setErr("Say what the prize is."); return; }
    setBusy(true);
    try {
      const endsAt = Math.floor(Date.now() / 1000) + days * 86400;
      const msg = compMessage(t.rungCovId, prize.trim(), metric, endsAt);
      const signature = await window.kasware.signMessage(msg);
      const r = await fetch(`${API}/competition`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tokenId: t.rungCovId, wallet, prize: prize.trim(),
                               metric, endsAt, note: note.trim(), signature }),
      });
      if (!r.ok) throw new Error(r.status === 403 ? "Only the token's creator can do this"
                                : r.status === 401 ? "Signature did not verify"
                                : `HTTP ${r.status}`);
      onDone();
    } catch (e) { setErr(String(e.message || e)); }
    finally { setBusy(false); }
  };

  return (
    <div style={{ display: "grid", gap: 12, marginTop: 6 }}>
      <label style={lbl}>
        <span style={lblText}>Prize</span>
        <input value={prize} onChange={(e) => setPrize(e.target.value)} maxLength={120}
          placeholder="500 KAS, 1M of the token, a whitelist spot…" style={inp} />
      </label>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <label style={{ ...lbl, flex: 1, minWidth: 170 }}>
          <span style={lblText}>Scored on</span>
          <select value={metric} onChange={(e) => setMetric(e.target.value)} style={inp}>
            <option value="volume">Volume traded</option>
            <option value="trades">Number of trades</option>
          </select>
        </label>
        <label style={{ ...lbl, flex: 1, minWidth: 130 }}>
          <span style={lblText}>Runs for</span>
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} style={inp}>
            <option value={1}>1 day</option>
            <option value={3}>3 days</option>
            <option value={7}>7 days</option>
            <option value={14}>14 days</option>
            <option value={30}>30 days</option>
          </select>
        </label>
      </div>
      <label style={lbl}>
        <span style={lblText}>Note (optional)</span>
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={400}
          placeholder="How you'll pay, any conditions…" style={inp} />
      </label>

      {err && <div style={{ color: C.red, fontSize: 12.5 }}>{err}</div>}

      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <button onClick={submit} disabled={busy} style={{
          background: C.jade, color: "#04120D", border: "none", borderRadius: 9,
          padding: "10px 18px", fontSize: 13.5, fontWeight: 700,
          cursor: busy ? "default" : "pointer", opacity: busy ? 0.6 : 1,
        }}>{busy ? "Signing…" : "Sign and publish"}</button>
        <button onClick={onCancel} style={linkBtn}>Cancel</button>
      </div>
      <p style={{ fontSize: 11.5, color: C.ashDim, lineHeight: 1.55, margin: 0 }}>
        You'll sign a message proving you're the creator. Nothing is spent, and the prize
        stays in your wallet: paying the winner is up to you.
      </p>
    </div>
  );
}

function Field({ label, value, accent }) {
  return (
    <span>
      <span style={{ display: "block", fontSize: 11, color: C.ashDim, marginBottom: 3 }}>{label}</span>
      <span style={{ fontSize: 14, fontFamily: MONO, color: accent ? C.amber : C.bone }}>{value}</span>
    </span>
  );
}

const linkBtn = { background: "none", border: "none", padding: 0, cursor: "pointer",
                  color: C.ash, fontSize: 12.5 };
const lbl = { display: "block" };
const lblText = { display: "block", fontSize: 11.5, color: C.ash, marginBottom: 5 };
const inp = { width: "100%", background: C.base, border: `1px solid ${C.line}`,
              borderRadius: 9, padding: "9px 11px", color: C.bone, fontSize: 13.5,
              fontFamily: "inherit", outline: "none" };
