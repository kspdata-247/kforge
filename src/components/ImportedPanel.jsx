import React, { useState } from "react";
import { C, MONO } from "../ui";
import { v6Post } from "../api";
import { signTransaction, canSignTransactions } from "../wallet.js";

/* Shown on an imported token's page (pool7). Liquidity on KForge is locked forever: new pools can never be
   withdrawn. Only pools created on testnet before that rule keep a time lock and an owner withdraw. */
const FOREVER = 1e15; // unlock times beyond this mean "never"

export default function ImportedPanel({ t, wallet, onDone }) {
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [txid, setTxid] = useState("");
  const unlock = Number(t.unlockTime || 0);
  const forever = unlock >= FOREVER;
  const unlocked = !forever && unlock > 0 && Date.now() > unlock + 60_000;

  async function withdraw() {
    setErr(""); setBusy("Preparing the withdraw…");
    try {
      if (!canSignTransactions()) throw new Error("Your wallet can't sign this transaction. Use KasWare or Kaspire.");
      const p = await v6Post("/v6/pool7/withdraw/prepare", { pool: t.rungCovId, owner: wallet });
      setBusy(`Confirm in your wallet: ${(p.kas / 1e8).toLocaleString(undefined, { maximumFractionDigits: 2 })} KAS and all the pool's tokens come back to you, and the pool closes.`);
      const signedTxJson = await signTransaction(p.tx.txJson, p.tx.inputIndexes);
      setBusy("Withdrawing…");
      const r = await v6Post("/v6/pool7/withdraw/submit", { id: p.id, signedTxJson });
      setTxid(r.txid); setBusy("");
      onDone && onDone();
    } catch (e) {
      setBusy(""); setErr(e.message || String(e));
    }
  }

  const status = forever ? "Liquidity locked forever"
    : unlocked ? `Liquidity unlocked since ${new Date(unlock).toLocaleString()}` : `Liquidity locked until ${new Date(unlock).toLocaleString()}`;

  return (
    <div style={{ background: C.panel, border: `1px solid ${forever ? C.jade : C.amber}`, borderRadius: 14, padding: "14px 16px", marginBottom: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <span style={{ border: `1px solid ${C.amber}`, color: C.amber, borderRadius: 999, padding: "3px 10px", fontSize: 12, fontWeight: 700 }}>Imported token</span>
        <span style={{ border: `1px solid ${forever ? C.jade : C.line}`, color: forever ? C.jade : C.ash, borderRadius: 999, padding: "3px 10px", fontSize: 12, fontWeight: 700 }}>{status}</span>
      </div>
      <div style={{ color: C.ash, fontSize: 13, lineHeight: 1.55, marginTop: 8 }}>
        A KCC-20 token added to KForge by its pool owner. It was not launched on KForge.
        {forever ? " Its pool's liquidity can never be withdrawn, by anyone." : unlocked ? " The owner can withdraw the pool's liquidity, which closes the pool." : " Until then, nobody can remove its liquidity."}
        {" "}As always, do your own research.
      </div>
      {unlocked && wallet && !txid && (
        <button onClick={withdraw} disabled={!!busy} style={{ marginTop: 12, padding: "9px 16px", borderRadius: 9, border: `1px solid ${C.amber}`,
          background: "none", color: C.amber, cursor: busy ? "not-allowed" : "pointer", fontWeight: 700, fontSize: 13 }}>
          Withdraw liquidity (pool owner)
        </button>
      )}
      {busy && <div style={{ marginTop: 10, color: C.jade, fontSize: 13 }}>{busy}</div>}
      {err && <div style={{ marginTop: 10, color: "#ff6b6b", fontSize: 13, wordBreak: "break-word" }}>{err}</div>}
      {txid && <div style={{ marginTop: 10, color: C.jade, fontSize: 13, wordBreak: "break-all" }}>Withdrawn. Transaction: <span style={{ fontFamily: MONO }}>{txid}</span></div>}
    </div>
  );
}
