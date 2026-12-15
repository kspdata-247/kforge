import React, { useState } from "react";
import { C, MONO } from "./ui";
import { v6Post } from "./api";
import { signTransaction, canSignTransactions } from "./wallet.js";

/* "Add token": create a KForge pool for a standard KCC-20 token the wallet already holds (pool7).
   The wallet signs both inputs (its KAS and its token holding); the API checks and submits. */
const label = { display: "block", fontSize: 12.5, color: C.ash, margin: "14px 0 6px", fontWeight: 600 };
const input = {
  width: "100%", boxSizing: "border-box", background: C.base, border: `1px solid ${C.line}`, borderRadius: 10,
  color: C.bone, padding: "11px 12px", fontSize: 14, outline: "none",
};

export default function AddTokenModal({ wallet, onClose, onDone }) {
  const [f, setF] = useState({ token: "", amount: "", kas: "1000", name: "", ticker: "", image: "", x: "", tg: "", web: "" });
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [done, setDone] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const ready = wallet && agree && /^[0-9a-fA-F]{64}$/.test(f.token.trim()) && Number(f.amount) > 0 && Number(f.kas) >= 1000
    && f.name.trim() && f.ticker.trim();

  async function create() {
    setErr(""); setBusy("Checking your token and preparing the pool…");
    try {
      if (!canSignTransactions()) throw new Error("Your wallet can't sign this transaction. Use KasWare or Kaspire.");
      const p = await v6Post("/v6/pool7/create/prepare", {
        token: f.token.trim().toLowerCase(), owner: wallet, amount: Math.round(Number(f.amount)), kas: Math.round(Number(f.kas) * 1e8),
        name: f.name.trim(), ticker: f.ticker.trim(), image: f.image.trim(), x: f.x.trim(), tg: f.tg.trim(), web: f.web.trim(),
        desc: "",
      });
      setBusy(`Confirm in your wallet: ${Number(f.kas)} KAS and your tokens go into the pool, locked until ${new Date(p.unlockTime).toLocaleString()}.`);
      const signedTxJson = await signTransaction(p.tx.txJson, p.tx.inputIndexes);
      setBusy("Creating the pool…");
      const r = await v6Post("/v6/pool7/create/submit", { id: p.id, signedTxJson });
      setDone({ pool: r.poolCovId, txid: r.txid, unlock: r.unlockTime || p.unlockTime });
      setBusy("");
      onDone && onDone();
    } catch (e) {
      setBusy(""); setErr(e.message || String(e));
    }
  }

  return (
    <div onClick={onClose} style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,.6)", backdropFilter: "blur(4px)",
      display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 16, overflowY: "auto",
    }}>
      <div onClick={(e) => e.stopPropagation()} style={{
        background: C.panel, border: `1px solid ${C.line}`, borderRadius: 20, padding: 26, width: 520, maxWidth: "100%", margin: "auto",
      }}>
        <h2 style={{ fontSize: 22, fontWeight: 800, color: C.bone, margin: "0 0 6px" }}>Add a token</h2>
        <p style={{ fontSize: 13.5, color: C.ash, lineHeight: 1.55, margin: "0 0 4px" }}>
          Create a KForge pool for a KCC-20 token you already hold. Anyone can then trade it here, and you earn 40% of every trading fee.
        </p>

        {done ? (
          <div style={{ marginTop: 18 }}>
            <div style={{ color: C.jade, fontWeight: 700, fontSize: 15, marginBottom: 10 }}>Pool created</div>
            <div style={{ fontSize: 13, color: C.ash, lineHeight: 1.7, wordBreak: "break-all" }}>
              Pool: <span style={{ fontFamily: MONO, color: C.bone }}>{done.pool}</span><br />
              Transaction: <span style={{ fontFamily: MONO, color: C.bone }}>{done.txid}</span><br />
              Liquidity unlocks: <span style={{ color: C.bone }}>{new Date(done.unlock).toLocaleString()}</span>
            </div>
            <button onClick={onClose} style={{ marginTop: 18, width: "100%", padding: "12px", borderRadius: 10, border: "none", cursor: "pointer",
              fontWeight: 700, fontSize: 14, color: C.base, background: `linear-gradient(180deg,${C.jadeLight},${C.jadeDeep})` }}>Done</button>
          </div>
        ) : (
          <>
            <label style={label}>Token id</label>
            <input style={{ ...input, fontFamily: MONO, fontSize: 12.5 }} value={f.token} onChange={set("token")} placeholder="64-character KCC-20 token id" />
            <label style={label}>Amount of your holding (exact, raw units)</label>
            <input style={input} value={f.amount} onChange={set("amount")} inputMode="numeric" placeholder="e.g. 1000000000" />
            <label style={label}>KAS to add (at least 1,000)</label>
            <input style={input} value={f.kas} onChange={set("kas")} inputMode="decimal" />
            <div style={{ display: "flex", gap: 10 }}>
              <div style={{ flex: 2 }}><label style={label}>Name</label><input style={input} value={f.name} onChange={set("name")} maxLength={32} /></div>
              <div style={{ flex: 1 }}><label style={label}>Ticker</label><input style={input} value={f.ticker} onChange={set("ticker")} maxLength={10} /></div>
            </div>
            <label style={label}>Image link (optional)</label>
            <input style={input} value={f.image} onChange={set("image")} placeholder="https://…" />
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <div style={{ flex: "1 1 140px" }}><label style={label}>X (optional)</label><input style={input} value={f.x} onChange={set("x")} /></div>
              <div style={{ flex: "1 1 140px" }}><label style={label}>Telegram (optional)</label><input style={input} value={f.tg} onChange={set("tg")} /></div>
            </div>
            <label style={label}>Website (optional)</label>
            <input style={input} value={f.web} onChange={set("web")} />

            <div style={{ marginTop: 18, border: `1px solid ${C.amber}`, borderRadius: 12, padding: "12px 14px", fontSize: 13, color: C.bone, lineHeight: 1.6 }}>
              Your KAS and tokens are <b>locked in the pool for 30 days</b>. After that, only this wallet can withdraw them, together with your 40% of trading fees.
              The token must be a standard KCC-20 token held in this wallet, in one holding of exactly the amount above. Tokens launched on KForge can't be added.
            </div>
            <label style={{ display: "flex", gap: 10, alignItems: "flex-start", marginTop: 12, fontSize: 13, color: C.bone, cursor: "pointer" }}>
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} style={{ marginTop: 3 }} />
              I understand the liquidity is locked for 30 days.
            </label>

            {!wallet && <div style={{ marginTop: 12, color: C.amber, fontSize: 13 }}>Connect your wallet first.</div>}
            {busy && <div style={{ marginTop: 12, color: C.jade, fontSize: 13 }}>{busy}</div>}
            {err && <div style={{ marginTop: 12, color: "#ff6b6b", fontSize: 13, wordBreak: "break-word" }}>{err}</div>}

            <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
              <button onClick={onClose} style={{ flex: 1, padding: "12px", borderRadius: 10, border: `1px solid ${C.line}`, background: "none",
                color: C.bone, cursor: "pointer", fontWeight: 600, fontSize: 14 }}>Cancel</button>
              <button onClick={create} disabled={!ready || !!busy} style={{ flex: 2, padding: "12px", borderRadius: 10, border: "none",
                cursor: ready && !busy ? "pointer" : "not-allowed", opacity: ready && !busy ? 1 : 0.5, fontWeight: 700, fontSize: 14, color: C.base,
                background: `linear-gradient(180deg,${C.jadeLight},${C.jadeDeep})` }}>Create pool</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
