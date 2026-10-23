import { sendKaspa, signMessage } from "../wallet.js";
import React, { useState, useEffect } from "react";
import { C, fmtKas, fmtTokens } from "../ui";
import { flDeposit } from "../api";

function countdown(ms) {
  if (ms <= 0) return "now";
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

export default function FairLaunchPanel({ t, wallet, onConnect, flData, flOpen, flPending, flClosed }) {
  const [now, setNow] = useState(Date.now());
  const [depositKas, setDepositKas] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [depositAddr, setDepositAddr] = useState(null);

  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(iv);
  }, []);

  const totalSompi = flData?.totalDepositedSompi || 0;
  const walletCount = flData?.fundedWalletCount || 0;
  const myShare = depositKas && totalSompi > 0
    ? ((parseFloat(depositKas) * 1e8) / (totalSompi + parseFloat(depositKas) * 1e8) * 200_000_000)
    : null;

  async function doDeposit() {
    if (!wallet) { onConnect(); return; }
    if (!depositKas || isNaN(parseFloat(depositKas))) return;
    setBusy(true);
    setStatus("Getting deposit address…");
    try {
      const r = await flDeposit({ tokenId: t.rungCovId, buyer: wallet });
      setDepositAddr(r.depositAddr);
      const sompi = Math.round(parseFloat(depositKas) * 1e8);
      setStatus("Approve transfer in Kasware…");
      await sendKaspa(r.depositAddr, sompi);
      setStatus(`Deposited ${depositKas} KAS. Your allocation will be calculated when the window closes.`);
    } catch (e) {
      setStatus(`Error: ${e?.message || e}`);
    }
    setBusy(false);
  }

  const panelStyle = {
    background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16, padding: 22, marginBottom: 16,
  };

  if (flPending) {
    const opens = t.fairLaunchWindowStart - now;
    return (
      <div style={panelStyle}>
        <div style={{ fontSize: 15, fontWeight: 700, color: C.bone, marginBottom: 4 }}>Fair launch window</div>
        <div style={{ fontSize: 13, color: C.ash, marginBottom: 16 }}>
          200M tokens distributed proportionally to all depositors. No bots, no speed advantage.
        </div>
        <div style={{ textAlign: "center", padding: "20px 0" }}>
          <div style={{ fontSize: 11, color: C.ash, letterSpacing: ".05em", marginBottom: 6 }}>OPENS IN</div>
          <div style={{ fontSize: 32, fontWeight: 800, color: C.amber, fontFamily: "'JetBrains Mono',monospace" }}>
            {countdown(opens)}
          </div>
        </div>
        <div style={{ fontSize: 12, color: C.ashDim, textAlign: "center" }}>
          {new Date(t.fairLaunchWindowStart).toLocaleString()}
        </div>
      </div>
    );
  }

  if (flClosed) {
    return (
      <div style={panelStyle}>
        <div style={{ fontSize: 15, fontWeight: 700, color: C.bone, marginBottom: 4 }}>Fair launch window closed</div>
        <div style={{ fontSize: 13, color: C.ash, marginBottom: 16 }}>
          Calculating proportional allocations and distributing tokens.
        </div>
        <div style={{ background: "rgba(0,207,155,.06)", border: `1px solid rgba(0,207,155,.15)`, borderRadius: 10, padding: 14 }}>
          <div style={{ fontSize: 12, color: C.ash }}>Total deposited</div>
          <div style={{ fontSize: 18, fontWeight: 700, color: C.jade, fontFamily: "'JetBrains Mono',monospace" }}>
            {fmtKas(totalSompi)} KAS
          </div>
          <div style={{ fontSize: 12, color: C.ash, marginTop: 4 }}>{walletCount} wallets participated</div>
        </div>
      </div>
    );
  }

  // flOpen
  const closes = t.fairLaunchWindowEnd - now;
  return (
    <div style={panelStyle}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <div style={{ fontSize: 15, fontWeight: 700, color: C.bone }}>Fair launch window</div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <div style={{ width: 7, height: 7, borderRadius: "50%", background: C.jade, animation: "pulse 2s ease infinite" }} />
          <span style={{ fontSize: 12, color: C.jade, fontWeight: 600 }}>OPEN</span>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
        <div style={{ background: C.panel2, borderRadius: 10, padding: 12 }}>
          <div style={{ fontSize: 11, color: C.ash, marginBottom: 4 }}>CLOSES IN</div>
          <div style={{ fontSize: 18, fontWeight: 700, color: C.amber, fontFamily: "'JetBrains Mono',monospace" }}>
            {countdown(closes)}
          </div>
        </div>
        <div style={{ background: C.panel2, borderRadius: 10, padding: 12 }}>
          <div style={{ fontSize: 11, color: C.ash, marginBottom: 4 }}>TOTAL DEPOSITED</div>
          <div style={{ fontSize: 18, fontWeight: 700, color: C.jade, fontFamily: "'JetBrains Mono',monospace" }}>
            {fmtKas(totalSompi)} KAS
          </div>
        </div>
        <div style={{ background: C.panel2, borderRadius: 10, padding: 12 }}>
          <div style={{ fontSize: 11, color: C.ash, marginBottom: 4 }}>WALLETS</div>
          <div style={{ fontSize: 18, fontWeight: 700, color: C.bone, fontFamily: "'JetBrains Mono',monospace" }}>
            {walletCount}
          </div>
        </div>
        <div style={{ background: C.panel2, borderRadius: 10, padding: 12 }}>
          <div style={{ fontSize: 11, color: C.ash, marginBottom: 4 }}>UP FOR GRABS</div>
          <div style={{ fontSize: 18, fontWeight: 700, color: C.bone, fontFamily: "'JetBrains Mono',monospace" }}>
            200M {t.ticker}
          </div>
        </div>
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 12, color: C.ash, marginBottom: 6 }}>Your deposit (KAS)</div>
        <input type="number" value={depositKas} onChange={e => setDepositKas(e.target.value)}
          placeholder="0"
          style={{ width: "100%", background: C.panel2, border: `1px solid ${C.line}`, borderRadius: 10,
            color: C.bone, fontSize: 15, padding: "10px 12px", boxSizing: "border-box" }} />
        {myShare && (
          <div style={{ fontSize: 12, color: C.ash, marginTop: 6 }}>
            Estimated allocation: ~{fmtTokens(myShare)} {t.ticker}
            <span style={{ color: C.ashDim }}> (if no more deposits)</span>
          </div>
        )}
        {t.fairLaunchWalletCap > 0 && (
          <div style={{ fontSize: 11.5, color: C.ashDim, marginTop: 4 }}>
            Per-wallet cap: {fmtKas(t.fairLaunchWalletCap)} KAS
          </div>
        )}
      </div>

      <button onClick={doDeposit} disabled={busy || !depositKas} style={{
        width: "100%", padding: 14, borderRadius: 11, border: "none",
        cursor: busy || !depositKas ? "default" : "pointer",
        fontWeight: 700, fontSize: 15, color: C.base,
        background: !depositKas ? C.ashDim : `linear-gradient(180deg,${C.jadeLight},${C.jadeDeep})`,
      }}>
        {!wallet ? "Connect wallet" : busy ? "Working…" : "Deposit KAS"}
      </button>

      {status && (
        <div style={{ fontSize: 13, color: C.ash, marginTop: 10, lineHeight: 1.5 }}>{status}</div>
      )}

      <div style={{ fontSize: 12, color: C.ashDim, marginTop: 12, lineHeight: 1.55 }}>
        Your KAS is held in a covenant. If tokens are not distributed within 1 hour of the window closing, you can reclaim it.
        Speed makes no difference — everyone who deposits before the window closes gets the same fair shot.
      </div>
    </div>
  );
}
