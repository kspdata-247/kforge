import { sendKaspa, signMessage, signInputSafeJson } from "../wallet.js";
import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  C, MONO, SOMPI, TOKENS_PER_STEP, fmtTokens, fmtKas, fmtFull,
  toTokens, toSteps, quoteBuy, quoteSell, quoteSwap, quoteSwapSell, spotPricePerToken, fmtPricePerToken,
} from "../ui";
import { Row, StatusBanner } from "./Bits";
import {
  buyDeposit, buyExecute, sellDeposit, sellExecute,
  swapDeposit, swapExecute, swapSellDeposit, swapSellExecute, graduate, getHoldings, consolidate, reclaim,
} from "../api";

/* Poll an execute endpoint. 402 means "deposit not visible yet" and is the only
   error we retry on. Anything else is a REAL failure and is surfaced at once —
   the old code retried everything for 80s and then reported a generic message,
   which is why on-chain failures looked like silence. */
async function pollExecute(fn, args, onTick) {
  let lastErr = null;
  for (let i = 0; i < 45; i++) {
    try {
      return await fn(args);
    } catch (e) {
      const msg = String(e?.message || e);
      lastErr = e;
      const is402 = msg.includes("402");
      if (!is402) throw e;                 // real error -> surface immediately
      onTick?.(i * 2);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw lastErr || new Error("timed out waiting for the deposit to confirm");
}

// 409 means different things per action: a buy lost a price race, a sell found the
// balance split across holdings, a graduate ran twice. One message for all three told
// buyers their token had graduated, which was simply wrong.
function errText(e, action) {
  const m = String(e?.message || e);
  if (m.includes("402")) return "The deposit has not appeared on-chain yet. It may still settle, so check your wallet.";
  if (m.includes("409")) {
    if (action === "buy") return "The price moved while you were confirming. Please try again.";
    if (action === "sell") return "Your balance is split across holdings. Your next buy merges them automatically; then you can sell the full amount.";
    return "Already graduated.";
  }
  if (m.includes("412")) return "The curve is not fully sold yet.";
  if (m.includes("502") || m.includes("BAD_GATEWAY")) return "The node rejected the transaction. Nothing was spent beyond your deposit.";
  if (m.includes("404")) return "Token not found on the server.";
  if (m.toLowerCase().includes("user rejected") || m.toLowerCase().includes("denied")) return "You cancelled the wallet request.";
  return m;
}

export default function TradePanel({ t, wallet, onConnect, onDone }) {
  const graduated = t.phase === "Graduated";
  const terminal = !graduated && t.sold >= t.curveSupply;
  const remainingTokens = toTokens(Math.max(0, t.curveSupply - t.sold));

  const [side, setSide] = useState("buy");
  const [amount, setAmount] = useState("");       // tokens (buy/sell) or KAS (swap)
  const [slippage, setSlippage] = useState(1);
  const [status, setStatus] = useState(() => {
    try {
      const saved = localStorage.getItem('kforge_pending_deposit');
      if (saved) {
        const { depositAddr, reclaimDeadline, tokenId } = JSON.parse(saved);
        if (tokenId === t.rungCovId && depositAddr && reclaimDeadline) {
          return { kind: 'error', message: 'Transaction failed',
            detail: 'The node rejected the transaction. Nothing was spent beyond your deposit.',
            depositAddr, reclaimDeadline };
        }
      }
    } catch(e) {}
    return { kind: 'idle' };
  });
  const [holdings, setHoldings] = useState(null);      // total, real tokens
  const [poolHoldings, setPoolHoldings] = useState(null);  // pool-tagged only

  const busy = status.kind === "pending";
  // A swap-sell spends the POOL-tagged UTXO only. Showing the combined balance had
  // the panel offering amounts the wallet could not sell.
  const spendable = graduated ? poolHoldings : holdings;

  const refreshHoldings = useCallback(() => {
    if (!wallet || !t?.rungCovId) { setHoldings(null); setPoolHoldings(null); return; }
    getHoldings(t.rungCovId, wallet)
      .then((r) => { setHoldings(r.balanceRaw || 0); setPoolHoldings(r.poolRaw || 0); })
      .catch(() => { setHoldings(null); setPoolHoldings(null); });
  }, [wallet, t?.rungCovId]);
  useEffect(() => { refreshHoldings(); }, [refreshHoldings]);

  // default amount: one step on curve, blank for pool
  useEffect(() => {
    if (graduated || terminal) { setAmount(""); return; }
    setAmount(String(Math.min(TOKENS_PER_STEP * 5, remainingTokens)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t.rungCovId, graduated, terminal]);

  const numeric = parseFloat(amount) || 0;

  const quote = useMemo(() => {
    if (!numeric) return null;
    if (graduated) {
      return side === "buy"
        ? quoteSwap(t, Math.round(numeric * SOMPI), slippage)
        : quoteSwapSell(t, numeric, slippage, spendable);
    }
    return side === "buy" ? quoteBuy(t, numeric) : quoteSell(t, numeric, holdings);
  }, [numeric, side, t, graduated, slippage, holdings]);

  /* --------------------------- actions --------------------------- */
  async function run() {
    if (!wallet) { onConnect(); return; }
    if (!quote || quote.error) return;
    setStatus({ kind: "pending", message: "Preparing transaction…" });
    try {
      if (graduated && side === "sell") {
        const sellTokens = Math.floor(numeric);
        const { depositAddr, costSompi, reclaimDeadline } = await swapSellDeposit({ tokenId: t.rungCovId, sellTokens, buyer: wallet });
        setStatus({ kind: "pending", message: "Approve the ownership proof in Kasware…", detail: `${fmtKas(costSompi)} KAS` });
        await sendKaspa(depositAddr, Number(costSompi));
        localStorage.setItem('kforge_pending_deposit', JSON.stringify({ depositAddr, reclaimDeadline, tokenId: t.rungCovId, kind: 'swapsell' }));
        setStatus({ kind: "pending", message: "Proof sent. Waiting for confirmation…", depositAddr, reclaimDeadline, depositKind: 'swapsell' });
        // Phase 1: get sighash for sellauth input
        let sighashRes = await pollExecute(swapSellExecute, { tokenId: t.rungCovId, sellTokens, buyer: wallet },
          (s) => setStatus({ kind: "pending", message: "Proof sent. Waiting for confirmation…", detail: `${s}s elapsed`, depositAddr }));
        let res;
        if (sighashRes.txid && sighashRes.txid.startsWith("sighash:")) {
          const sighash = sighashRes.txid.slice(8);
          setStatus({ kind: "pending", message: "Approve the sell signature in Kasware…", depositAddr });
          const sigHex = await signMessage(sighash);
          const sigWithHashtype = sigHex + "81";
          setStatus({ kind: "pending", message: "Submitting swap sell…", depositAddr });
          res = await swapSellExecute({ tokenId: t.rungCovId, sellTokens, buyer: wallet, sellAuthSigHex: sigWithHashtype });
        } else {
          res = sighashRes;
        }
        finish(`Sold ${fmtTokens(sellTokens)} ${t.ticker} for ${fmtKas(quote.youReceive)} KAS`, res.txid);
      } else if (graduated) {
        const addKas = Math.round(numeric * SOMPI);
        const { depositAddr, costSompi, reclaimDeadline } = await swapDeposit({ tokenId: t.rungCovId, addKas, buyer: wallet });
        setStatus({ kind: "pending", message: "Approve the transfer in Kasware…" });
        await sendKaspa(depositAddr, Number(costSompi));
        localStorage.setItem('kforge_pending_deposit', JSON.stringify({ depositAddr, reclaimDeadline, tokenId: t.rungCovId }));
        setStatus({ kind: "pending", message: "Deposit sent. Waiting for confirmation…", depositAddr, reclaimDeadline });
        // the quote's deadline is baked into the deposit address; a fresh one would
        // derive a different address and the deposit could not be spent
        const res = await pollExecute(swapExecute, { tokenId: t.rungCovId, addKas, buyer: wallet, reclaimDeadline },
          (s) => setStatus({ kind: "pending", message: "Deposit sent. Waiting for confirmation…", detail: `${s}s elapsed` }));
        finish(`Swapped for ${fmtTokens(quote.youReceive)} ${t.ticker}`, res.txid);
        // Pool holdings fragment exactly like curve ones: each swap-buy creates its own
        // UTXO and a swap-sell spends only the largest. Without this they accumulated
        // to five UTXOs and most of the balance became unsellable.
        setTimeout(() => {
          consolidate({ tokenId: t.rungCovId, wallet })
            .then((r) => r.txid && console.log("consolidated:", r.txid))
            .catch(() => {});
        }, 12000);
      } else if (side === "buy") {
        const qty = quote.qty;
        const { depositAddr, costSompi, reclaimDeadline } = await buyDeposit({ tokenId: t.rungCovId, qty, buyer: wallet });
        setStatus({ kind: "pending", message: "Approve the transfer in Kasware…", detail: `${fmtKas(costSompi)} KAS` });
        const depositTxid = await sendKaspa(depositAddr, Number(costSompi));
        setStatus({ kind: "pending", message: "Deposit sent. Waiting for confirmation…", depositAddr, reclaimDeadline });
        // Phase 1. A first buy executes immediately and returns a txid. A repeat buy merges
        // into the existing holding, so the API returns "sighash:<hex>" for the SellAuth
        // input that authorises spending it. The deadline and depositTxid must stay the
        // same across both phases: the deposit address bakes the deadline in.
        const first = await pollExecute(buyExecute, { tokenId: t.rungCovId, qty, buyer: wallet, depositTxid, reclaimDeadline },
          (s) => setStatus({ kind: "pending", message: "Deposit sent. Waiting for confirmation…", detail: `${s}s elapsed` }));
        let res;
        if (first.txid && first.txid.startsWith("pskt:")) {
          // "pskt:<inputIndex>:<Safe JSON>" — the wallet signs that input of the real transaction
          const rest = first.txid.slice(5);
          const colon = rest.indexOf(":");
          const signIndex = parseInt(rest.slice(0, colon), 10);
          const txJson = rest.slice(colon + 1);
          setStatus({ kind: "pending", message: "Approve the merge signature in your wallet…", detail: "Combines this buy with your existing balance", depositAddr, reclaimDeadline });
          const sigHex = await signInputSafeJson(txJson, signIndex);
          setStatus({ kind: "pending", message: "Submitting buy…", depositAddr, reclaimDeadline });
          res = await buyExecute({ tokenId: t.rungCovId, qty, buyer: wallet, depositTxid, reclaimDeadline, sellAuthSigHex: sigHex });
        } else {
          res = first;
        }
        // No background consolidate: the buy itself merged the balance into one holding,
        // and consolidating afterwards would spend the SellAuth proof this buy just left,
        // which the next merge and the next sell both need.
        finish(`Bought ${fmtTokens(quote.youReceive)} ${t.ticker}`, res.txid);
      } else {
        const qty = quote.qty;
        const { depositAddr, costSompi } = await sellDeposit({ tokenId: t.rungCovId, qty, buyer: wallet });
        setStatus({ kind: "pending", message: "Approve the proof deposit in Kasware…", detail: `${fmtKas(costSompi)} KAS` });
        await sendKaspa(depositAddr, Number(costSompi));
        setStatus({ kind: "pending", message: "Proof sent. Waiting for confirmation…" });
        // Phase 1: get sighash for the sellauth input
        let sighashRes;
        try {
          sighashRes = await pollExecute(sellExecute, { tokenId: t.rungCovId, qty, buyer: wallet },
            (s) => setStatus({ kind: "pending", message: "Proof sent. Waiting for confirmation…", detail: `${s}s elapsed` }));
        } catch (e) {
          if (!String(e?.message || e).includes("409")) throw e;
          setStatus({ kind: "pending", message: "Merging holdings before sell…" });
          await consolidate({ tokenId: t.rungCovId, wallet }).catch(() => {});
          await new Promise(r => setTimeout(r, 8000));
          sighashRes = await pollExecute(sellExecute, { tokenId: t.rungCovId, qty, buyer: wallet },
            (s) => setStatus({ kind: "pending", message: "Sell in progress…", detail: `${s}s elapsed` }));
        }
        // The API returns "sighash:<hex>" when it needs the buyer to sign the sellauth input
        let res;
        if (sighashRes.txid && sighashRes.txid.startsWith("sighash:")) {
          const sighash = sighashRes.txid.slice(8);
          setStatus({ kind: "pending", message: "Approve the sell signature in Kasware…" });
          // Sign the sighash with Kasware — SIG_HASH_ALL|ANYONECANPAY (0x81)
          const sigHex = await signMessage(sighash);
          const sigWithHashtype = sigHex + "81";
          setStatus({ kind: "pending", message: "Submitting sell…" });
          res = await sellExecute({ tokenId: t.rungCovId, qty, buyer: wallet, sellAuthSigHex: sigWithHashtype });
        } else {
          res = sighashRes;
        }
        finish(`Sold ${fmtTokens(quote.youSell)} ${t.ticker} for ${fmtKas(quote.youReceive)} KAS`, res.txid);
      }
    } catch (e) {
      setStatus(prev => ({ kind: "error", message: "Transaction failed",
        detail: errText(e, graduated ? (side === "buy" ? "swap" : "swapsell") : side),
        depositAddr: prev.depositAddr, reclaimDeadline: prev.reclaimDeadline,
        depositKind: prev.depositKind }));
    }
  }

  async function doGraduate() {
    setStatus({ kind: "pending", message: "Graduating to the AMM pool…" });
    try {
      const res = await graduate(t.rungCovId);
      finish("Graduated. The pool is live", res.txid);
    } catch (e) {
      // 412 or 409 means the curve is no longer at Terminal. After a click on a Terminal
      // token, that means someone graduated it first — often the server itself, which
      // retries stuck graduations every few minutes. The pool is live either way, so
      // this is success, not a failure. (It used to pass the trade side as the action,
      // so a buy tab reported "the price moved" for a graduation race.)
      const m = String(e?.message || e);
      if (m.includes("412") || m.includes("409")) {
        finish("Already graduated. The pool is live");
        return;
      }
      setStatus({ kind: "error", message: "Graduation failed", detail: errText(e, "graduate") });
    }
  }

  async function doReclaim() {
    if (!status.depositAddr) return;
    setStatus(prev => ({ ...prev, kind: "pending", message: "Reclaiming deposit…" }));
    try {
      const isSwapSell = status.depositKind === 'swapsell';
      if (isSwapSell) {
        const r1 = await reclaim({ depositAddr: status.depositAddr });
        if (!r1.sigHashHex) throw new Error("No sighash returned");
        const sig = await signMessage(r1.sigHashHex);
        const r2 = await reclaim({ depositAddr: status.depositAddr, signatureHex: sig });
        if (!r2.txid) throw new Error("No txid returned");
        localStorage.removeItem('kforge_pending_deposit');
        setStatus({ kind: "done", message: `Deposit reclaimed — ${fmtKas(r2.returnedSompi)} KAS returned`, txid: r2.txid });
      } else {
        const r = await reclaim({ depositAddr: status.depositAddr });
        if (!r.txid) throw new Error("No txid returned");
        localStorage.removeItem('kforge_pending_deposit');
        setStatus({ kind: "done", message: `Deposit reclaimed — ${fmtKas(r.returnedSompi)} KAS returned`, txid: r.txid });
      }
    } catch(e) {
      const msg = String(e?.message || e);
      if (msg.includes("412")) {
        setStatus(prev => ({ ...prev, kind: "error", message: "Transaction failed",
          detail: "The node rejected the transaction. Nothing was spent beyond your deposit." }));
      } else {
        setStatus(prev => ({ ...prev, kind: "error", message: "Reclaim failed", detail: msg }));
      }
    }
  }

  function finish(message, txid) {
    localStorage.removeItem('kforge_pending_deposit');
    setStatus({ kind: "done", message, txid });
    setAmount("");
    // 3s is before the new token UTXO has settled, so the panel showed the pre-trade
    // balance and the next trade was sized against a number that no longer existed.
    // Refresh twice: once early for responsiveness, once late for accuracy.
    // A token UTXO settles at a variable time, so a fixed delay reads the pre-trade
    // balance and the next trade is sized against tokens that are already gone.
    // Poll until the number actually changes, then stop.
    const before = graduated ? poolHoldings : holdings;
    setHoldings(null); setPoolHoldings(null);
    onDone?.();
    let tries = 0;
    const iv = setInterval(async () => {
      tries += 1;
      try {
        const r = await getHoldings(t.rungCovId, wallet);
        const now = graduated ? (r.poolRaw || 0) : (r.balanceRaw || 0);
        setHoldings(r.balanceRaw || 0); setPoolHoldings(r.poolRaw || 0);
        if (now !== before || tries >= 20) clearInterval(iv);
      } catch { if (tries >= 20) clearInterval(iv); }
    }, 3000);
  }

  /* --------------------------- render --------------------------- */
  const inputLabel = graduated
    ? (side === "buy" ? "KAS to spend" : `${t.ticker} to sell`)
    : side === "buy" ? `${t.ticker} to buy` : `${t.ticker} to sell`;
  const presets = graduated
    ? (side === "buy" ? [10, 50, 250, 1000]
       : spendable ? [0.25, 0.5, 0.75, 1].map((f) => Math.floor(spendable * f)).filter((v, i, a) => v > 0 && a.indexOf(v) === i) : [])
    : side === "buy"
    ? [1, 5, 25, 100].map((m) => m * TOKENS_PER_STEP).filter((v) => v <= remainingTokens)
    : holdings
    // sell: quarter / half / three-quarters / all of the real balance, each
    // rounded down to a whole step so the amount is actually tradeable.
    ? [0.25, 0.5, 0.75, 1]
        .map((f) => toTokens(toSteps(holdings * f)))
        .filter((v, i, a) => v > 0 && a.indexOf(v) === i)
    : [];

  return (
    <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16, padding: 22 }}>
      {/* header + side toggle */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <span style={{ fontSize: 15, fontWeight: 700, color: C.bone }}>
          {terminal ? "Curve complete" : graduated ? "Swap" : side === "buy" ? "Buy" : "Sell"}
        </span>
        {!terminal && (
          <div style={{ display: "flex", background: C.panel2, borderRadius: 8, padding: 3, gap: 2 }}>
            {[["buy", "Buy"], ["sell", "Sell"]].map(([s, l]) => (
              <button key={s} onClick={() => { setSide(s); setAmount(""); }} disabled={busy} style={{
                fontSize: 12.5, fontWeight: 600, padding: "5px 14px", borderRadius: 6, border: "none",
                cursor: busy ? "default" : "pointer",
                background: side === s ? (s === "buy" ? C.jadeDim : C.amberDim) : "transparent",
                color: side === s ? (s === "buy" ? C.jade : C.amber) : C.ash,
              }}>{l}</button>
            ))}
          </div>
        )}
      </div>

      {/* TERMINAL: no buy form at all — the curve is sold out */}
      {terminal ? (
        <>
          <p style={{ fontSize: 13.5, color: C.ash, lineHeight: 1.6, margin: "0 0 16px" }}>
            All {fmtTokens(toTokens(t.curveSupply))} {t.ticker} on the bonding curve have sold.
            Graduating casts the {fmtKas(t.accumulated)} KAS raised into an ownerless AMM pool
            together with {fmtTokens(t.poolReserveRaw || 200_000_000)} {t.ticker}. Anyone can trigger it,
            and it costs you nothing, because the protocol pays the network fee.
          </p>
          <button onClick={doGraduate} disabled={busy} style={btn(C.amberLight, C.amberDeep, busy)}>
            {busy ? "Graduating…" : "Graduate to AMM"}
          </button>
        </>
      ) : (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 7 }}>
            <label style={{ fontSize: 11, color: C.ash, textTransform: "uppercase", letterSpacing: "0.06em" }}>
              {inputLabel}
            </label>
            {side === "sell" && (
              spendable == null ? (
                <span style={{ color: C.ashDim, fontSize: 11.5, fontFamily: MONO }}>checking balance…</span>
              ) : spendable === 0 ? (
                <span style={{ color: C.ashDim, fontSize: 11.5, fontFamily: MONO }}>nothing to sell</span>
              ) : (
                <button onClick={() => setAmount(String(spendable))} style={{
                  background: "none", border: "none", color: C.jade, fontSize: 11.5,
                  fontFamily: MONO, cursor: "pointer", padding: 0,
                }}>holding {fmtTokens(spendable)} · max</button>
              )
            )}
            {!graduated && side === "buy" && (
              <span style={{ fontSize: 11.5, color: C.ashDim, fontFamily: MONO }}>
                {fmtTokens(remainingTokens)} left
              </span>
            )}
          </div>

          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
            placeholder="0" inputMode="decimal" disabled={busy}
            style={{
              width: "100%", boxSizing: "border-box",
              background: C.base, border: `1px solid ${C.line}`, borderRadius: 10,
              color: C.bone, fontSize: 22, fontFamily: MONO,
              padding: "13px 15px", outline: "none", letterSpacing: "-0.02em",
            }}
            onFocus={(e) => (e.target.style.borderColor = C.jadeDim)}
            onBlur={(e) => (e.target.style.borderColor = C.line)}
          />

          {presets.length > 0 && (
            <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
              {presets.map((v, i) => (
                <button key={v} onClick={() => setAmount(String(v))} disabled={busy} style={{
                  flex: 1, background: C.panel2, border: `1px solid ${C.line}`, color: C.ash,
                  fontSize: 12, fontFamily: MONO, padding: "6px 4px", borderRadius: 7,
                  cursor: busy ? "default" : "pointer",
                }}>{
                  // sell presets are fractions of the holding, so label them that way:
                  // raw token counts read as arbitrary numbers
                  side === "sell"
                    ? (["25%", "50%", "75%", "Max"][i] || fmtTokens(v))
                    : graduated ? `${v}` : fmtTokens(v)
                }</button>
              ))}
            </div>
          )}

          {!graduated && numeric > 0 && numeric % TOKENS_PER_STEP !== 0 && (
            <div style={{ fontSize: 11.5, color: C.amber, marginTop: 8 }}>
              Rounds to {fmtTokens(toTokens(toSteps(numeric)))}, because trades settle in units of{" "}
              {fmtTokens(TOKENS_PER_STEP)} {t.ticker}.
            </div>
          )}

          {/* quote */}
          {quote?.error ? (
            <div style={{ fontSize: 12.5, color: C.red, marginTop: 14 }}>{quote.error}</div>
          ) : quote ? (
            <div style={{ display: "grid", gap: 9, margin: "16px 0 4px" }}>
              {graduated && side === "sell" ? (
                <>
                  <Row k="You sell" v={`${fmtTokens(quote.tokensIn)} ${t.ticker}`} />
                  <Row k="You receive" v={`${fmtKas(quote.youReceive)} KAS`} accent />
                  <Row k="Minimum received" v={`${fmtKas(quote.minReceived)} KAS`} dim />
                  <Row k="Pool fee (1%)" v={`${fmtKas(quote.fee)} KAS`} dim />
                  <Row k="Price impact" v={`${quote.priceImpact.toFixed(2)}%`}
                    danger={Math.abs(quote.priceImpact) > 5} dim={Math.abs(quote.priceImpact) <= 5} />
                </>
              ) : graduated ? (
                <>
                  <Row k="You receive" v={`${fmtTokens(quote.youReceive)} ${t.ticker}`} accent />
                  <Row k="Minimum received" v={`${fmtTokens(quote.minReceived)} ${t.ticker}`} dim />
                  <Row k="Pool fee (1%)" v={`${fmtKas(quote.fee)} KAS`} dim />
                  <Row k="Price impact" v={`${quote.priceImpact.toFixed(2)}%`}
                    danger={Math.abs(quote.priceImpact) > 5} dim={Math.abs(quote.priceImpact) <= 5} />
                  <Row k="Total" v={`${fmtKas(quote.kasIn)} KAS`} />
                </>
              ) : side === "buy" ? (
                <>
                  <Row k="You receive" v={`${fmtTokens(quote.youReceive)} ${t.ticker}`} accent />
                  <Row k="Average price" v={`${fmtPricePerToken(quote.avgPrice)} KAS`} dim />
                  <Row k="Protocol fee (1%)" v={`${fmtKas(quote.fee)} KAS`} dim />
                  {quote.burned > 0 && <Row k="Burned (1%)" v={`${fmtTokens(quote.burned)} ${t.ticker}`} dim />}
                  <Row k="Total cost" v={`${fmtKas(quote.total)} KAS`} />
                </>
              ) : (
                <>
                  <Row k="You sell" v={`${fmtTokens(quote.youSell)} ${t.ticker}`} />
                  <Row k="Curve refund" v={`${fmtKas(quote.released)} KAS`} dim />
                  <Row k="Protocol fee (1%)" v={`${fmtKas(quote.fee)} KAS`} dim />
                  <Row k="You receive" v={`${fmtKas(quote.youReceive)} KAS`} accent />
                </>
              )}
            </div>
          ) : null}

          {/* slippage for pool swaps */}
          {graduated && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "14px 0 4px" }}>
              <span style={{ fontSize: 12, color: C.ash }}>Max slippage</span>
              {[0.5, 1, 3].map((s) => (
                <button key={s} onClick={() => setSlippage(s)} style={{
                  fontSize: 12, fontWeight: 600, padding: "5px 12px", borderRadius: 20, border: "none",
                  cursor: "pointer",
                  background: slippage === s ? C.jade : C.panel2,
                  color: slippage === s ? C.base : C.ash,
                }}>{s}%</button>
              ))}
            </div>
          )}

          <button onClick={run} disabled={busy || !quote || !!quote?.error}
            style={{ ...btn(C.jadeLight, C.jadeDeep, busy || !quote || !!quote?.error), marginTop: 16 }}>
            {!wallet ? "Connect wallet"
              : busy ? "Working…"
              : graduated ? "Swap"
              : side === "buy" ? `Buy ${t.ticker}` : `Sell ${t.ticker}`}
          </button>
        </>
      )}

      <StatusBanner state={status} onDismiss={() => setStatus({ kind: "idle" })} />
      {status.kind === "error" && status.depositAddr && (() => {
        const now = Date.now();
        const ready = !status.reclaimDeadline || now >= status.reclaimDeadline;
        const minsLeft = status.reclaimDeadline ? Math.ceil((status.reclaimDeadline - now) / 60000) : null;
        return (
          <div style={{ marginTop: 12, padding: "12px 14px", background: "rgba(255,174,79,.07)",
            border: "1px solid rgba(255,174,79,.2)", borderRadius: 10, fontSize: 13 }}>
            {ready ? (
              <>
                <div style={{ color: C.ash, marginBottom: 8 }}>Your deposit is recoverable. Click to reclaim your KAS.</div>
                <button onClick={doReclaim} disabled={busy}
                  style={{ ...btn(C.amberLight, C.amberDeep, busy), padding: "10px 0" }}>
                  Reclaim deposit
                </button>
              </>
            ) : (
              <div style={{ color: C.ash }}>
                Your KAS is safe in the deposit covenant.
                {minsLeft !== null && minsLeft > 0 && ` It can be reclaimed in ~${minsLeft} minute${minsLeft !== 1 ? "s" : ""}.`}
              </div>
            )}
          </div>
        );
      })()}

      <p style={{ fontSize: 11.5, color: C.ashDim, lineHeight: 1.55, marginTop: 14, marginBottom: 0 }}>
        You sign one plain transfer; the covenant enforces price, fee and supply on-chain.
        No admin key, no sequencer, no custody.
      </p>
    </div>
  );
}

function btn(a, b, disabled) {
  return {
    width: "100%", padding: 14, borderRadius: 11, border: "none",
    cursor: disabled ? "default" : "pointer", fontWeight: 700, fontSize: 15,
    color: disabled ? C.ash : C.base,
    background: disabled ? C.panel2 : `linear-gradient(180deg,${a},${b})`,
  };
}
