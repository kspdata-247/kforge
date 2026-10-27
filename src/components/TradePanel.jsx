import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { sendKaspa } from "../wallet.js";
import {
  C, MONO, SOMPI, TOKENS_PER_STEP, fmtTokens, fmtKas,
  toTokens, toSteps, quoteBuy, quoteSell, quoteSwap, quoteSwapSell, fmtPricePerToken,
} from "../ui";
import { Row, StatusBanner } from "./Bits";
import { v6Post, getHoldings } from "../api";
import { refFor } from "../referral";

/* Trades are prepared by the API, signed in the user's wallet and submitted back. The
   wallet's signature (SIGHASH_ALL) covers every output, and the API checks it against the
   user's key before broadcasting. A curve buy falls back to a one-time deposit address when
   the wallet cannot sign transactions. */

const DEPOSIT_KEY = "kforge_v6_deposit";

function canSign() { return typeof window !== "undefined" && !!window.kasware?.signPskt; }

async function walletSign(txJson, indexes) {
  if (!canSign()) throw new Error("Your wallet cannot sign this transaction. Kasware can.");
  const signed = await window.kasware.signPskt({ txJsonString: txJson, options: { signInputs: indexes.map((i) => ({ index: i, sighashType: 1 })) } });
  return typeof signed === "string" ? signed : JSON.stringify(signed);
}

function errText(e) {
  const m = String(e?.message || e?.error || e);
  const low = m.toLowerCase();
  if (low.includes("user rejected") || low.includes("denied") || low.includes("cancel")) return "You cancelled the wallet request.";
  if (low.includes("after current approval")) return "Your wallet already has a request open. Finish or close it, then try again.";
  if (low.includes("no single holding")) return "Your balance is split across several holdings. Merge them first, then sell.";
  if (low.includes("no single wallet utxo")) return m + ".";
  return m;
}

export default function TradePanel({ t, wallet, onConnect, onDone }) {
  const graduated = t.phase === "Graduated";
  const terminal = !graduated && t.sold >= t.curveSupply;
  const remainingTokens = toTokens(Math.max(0, t.curveSupply - t.sold));
  const token = t.rungCovId;

  const [side, setSide] = useState("buy");
  const [amount, setAmount] = useState("");       // tokens (curve, pool sell) or KAS (pool buy)
  const [slippage, setSlippage] = useState(1);
  const [status, setStatus] = useState({ kind: "idle" });
  const [deposit, setDeposit] = useState(() => {
    try { const d = JSON.parse(localStorage.getItem(DEPOSIT_KEY) || "null"); return d && d.token === token ? d : null; } catch { return null; }
  });
  const [holdings, setHoldings] = useState(null);   // total, real tokens
  const [largest, setLargest] = useState(null);     // the largest single holding: what one sell can use
  const [pieces, setPieces] = useState(0);          // how many holdings the balance is split across
  const inFlight = useRef(false);                   // one wallet request at a time

  const busy = status.kind === "pending";
  const split = pieces > 1 && holdings > largest;

  const refreshHoldings = useCallback(() => {
    if (!wallet || !token) { setHoldings(null); setLargest(null); setPieces(0); return Promise.resolve(null); }
    return getHoldings(token, wallet)
      .then((r) => { setHoldings(r.balanceRaw || 0); setLargest(r.poolRaw || 0); setPieces((r.utxos || []).length); return r; })
      .catch(() => { setHoldings(null); setLargest(null); setPieces(0); return null; });
  }, [wallet, token]);
  useEffect(() => { refreshHoldings(); }, [refreshHoldings]);

  useEffect(() => {
    if (graduated || terminal) { setAmount(""); return; }
    setAmount(String(Math.min(TOKENS_PER_STEP * 5, remainingTokens)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, graduated, terminal]);

  const numeric = parseFloat(amount) || 0;
  const quote = useMemo(() => {
    if (!numeric) return null;
    if (graduated) return side === "buy" ? quoteSwap(t, Math.round(numeric * SOMPI), slippage) : quoteSwapSell(t, numeric, slippage, largest);
    return side === "buy" ? quoteBuy(t, numeric) : quoteSell(t, numeric, largest);
  }, [numeric, side, t, graduated, slippage, largest]);

  /* run one prepare -> sign -> submit round, with the wallet lock held */
  async function signed(prepare, prepareBody, submit, label) {
    setStatus({ kind: "pending", message: "Preparing transaction…" });
    const p = await v6Post(prepare, prepareBody);
    setStatus({ kind: "pending", message: `Approve the ${label} in your wallet…` });
    const indexes = p.inputIndexes || [p.inputIndex];
    const signedTx = await walletSign(p.txJson, indexes);
    setStatus({ kind: "pending", message: "Submitting…" });
    const body = p.id ? { id: p.id, signedTxJson: signedTx, ref: refFor(token) } : { sighash: p.sighash, signedTxJson: signedTx, ref: refFor(token) };
    return { p, r: await v6Post(submit, body) };
  }

  async function run() {
    if (!wallet) { onConnect(); return; }
    if (!quote || quote.error || inFlight.current) return;
    inFlight.current = true;
    try {
      if (graduated && side === "buy") {
        // the user enters what they spend; the pool takes it net of its 1% fee
        const kas = Math.floor((numeric * SOMPI * 100) / 101);
        const { p, r } = await signed("/v6/swap/buy/prepare", { token, kas, buyer: wallet }, "/v6/swap/submit", "swap");
        finish(`Swapped for ${fmtTokens(p.tokens)} ${t.ticker}`, r.txid);
      } else if (graduated) {
        const tokens = Math.floor(numeric);
        const { p, r } = await signed("/v6/swap/sell/prepare", { token, tokens, seller: wallet }, "/v6/swap/submit", "sale");
        finish(`Sold ${fmtTokens(tokens)} ${t.ticker} for ${fmtKas(p.payout)} KAS`, r.txid);
      } else if (side === "buy") {
        if (canSign()) {
          const { r } = await signed("/v6/buy/direct/prepare", { token, qty: quote.qty, buyer: wallet }, "/v6/buy/direct/submit", "purchase");
          finish(`Bought ${fmtTokens(quote.youReceive)} ${t.ticker}`, r.txid);
        } else {
          await depositBuy(quote.qty);
        }
      } else {
        const { p, r } = await signed("/v6/sell/prepare", { token, qty: quote.qty, seller: wallet }, "/v6/sell/submit", "sale");
        finish(`Sold ${fmtTokens(quote.youSell)} ${t.ticker} for ${fmtKas(p.payout)} KAS`, r.txid);
      }
    } catch (e) {
      setStatus({ kind: "error", message: "Transaction failed", detail: errText(e) });
    } finally {
      inFlight.current = false;
    }
  }

  /* a curve buy paid by an ordinary transfer to a one-time deposit address */
  async function depositBuy(qty) {
    setStatus({ kind: "pending", message: "Getting a quote…" });
    const q = await v6Post("/v6/buy/quote", { token, qty, buyer: wallet });
    const d = { token, qty, buyer: wallet, reclaimDeadline: q.reclaimDeadline, depositAddress: q.depositAddress };
    setStatus({ kind: "pending", message: "Approve the transfer in your wallet…", detail: `${fmtKas(q.depositAmount)} KAS` });
    await sendKaspa(q.depositAddress, Number(q.depositAmount));
    localStorage.setItem(DEPOSIT_KEY, JSON.stringify(d)); setDeposit(d);
    for (let i = 0; i < 60; i++) {
      setStatus({ kind: "pending", message: "Deposit sent. Waiting for it to appear…", detail: `${i * 2}s` });
      try {
        const r = await v6Post("/v6/buy/execute", { token, qty, buyer: wallet, reclaimDeadline: q.reclaimDeadline });
        localStorage.removeItem(DEPOSIT_KEY); setDeposit(null);
        finish(`Bought ${fmtTokens(r.tokens)} ${t.ticker}`, r.txid);
        return;
      } catch (e) {
        if (e.status !== 409 && !String(e.message).includes("not found yet")) throw e;
        await new Promise((res) => setTimeout(res, 2000));
      }
    }
    throw new Error("The deposit has not appeared yet. If it never does, you can reclaim it after the deadline.");
  }

  async function doReclaim() {
    if (!deposit || inFlight.current) return;
    inFlight.current = true;
    setStatus({ kind: "pending", message: "Reclaiming your deposit…" });
    try {
      const r = await v6Post("/v6/buy/reclaim", { token: deposit.token, qty: deposit.qty, buyer: deposit.buyer, reclaimDeadline: deposit.reclaimDeadline });
      localStorage.removeItem(DEPOSIT_KEY); setDeposit(null);
      setStatus({ kind: "done", message: "Deposit returned to your wallet", txid: (r.txids || [])[0] });
    } catch (e) {
      setStatus({ kind: "error", message: "Reclaim failed", detail: errText(e) });
    } finally { inFlight.current = false; }
  }

  async function doMerge() {
    if (!wallet || inFlight.current) return;
    inFlight.current = true;
    try {
      const { r } = await signed("/v6/consolidate/prepare", { token, owner: wallet }, "/v6/consolidate/submit", "merge");
      finish(`Merged ${r.merged} holdings into one`, r.txid);
    } catch (e) {
      setStatus({ kind: "error", message: "Merge failed", detail: errText(e) });
    } finally { inFlight.current = false; }
  }

  function finish(message, txid) {
    setStatus({ kind: "done", message, txid });
    setAmount("");
    const before = holdings;
    onDone?.();
    let tries = 0;
    const iv = setInterval(async () => {
      tries += 1;
      const r = await refreshHoldings();
      if ((r && (r.balanceRaw || 0) !== before) || tries >= 20) clearInterval(iv);
    }, 3000);
  }

  /* --------------------------- render --------------------------- */
  const spendable = largest;
  const inputLabel = graduated ? (side === "buy" ? "KAS to spend" : `${t.ticker} to sell`) : side === "buy" ? `${t.ticker} to buy` : `${t.ticker} to sell`;
  const presets = graduated
    ? (side === "buy" ? [10, 50, 250, 1000]
       : spendable ? [0.25, 0.5, 0.75, 1].map((f) => Math.floor(spendable * f)).filter((v, i, a) => v > 0 && a.indexOf(v) === i) : [])
    : side === "buy"
    ? [1, 5, 25, 100].map((m) => m * TOKENS_PER_STEP).filter((v) => v <= remainingTokens)
    : spendable
    ? [0.25, 0.5, 0.75, 1].map((f) => toTokens(toSteps(spendable * f))).filter((v, i, a) => v > 0 && a.indexOf(v) === i)
    : [];
  const reclaimReady = deposit && Date.now() >= deposit.reclaimDeadline;
  const minsLeft = deposit ? Math.max(0, Math.ceil((deposit.reclaimDeadline - Date.now()) / 60000)) : 0;

  return (
    <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16, padding: 22 }}>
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

      {terminal ? (
        <p style={{ fontSize: 13.5, color: C.ash, lineHeight: 1.6, margin: "0 0 4px" }}>
          All {fmtTokens(toTokens(t.curveSupply))} {t.ticker} on the bonding curve have sold. The {fmtKas(t.accumulated)} KAS raised
          moves into an ownerless pool with {fmtTokens(t.poolReserveRaw || toTokens(1000 - t.curveSupply))} {t.ticker} automatically,
          within moments. Trading continues there.
        </p>
      ) : (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 7 }}>
            <label style={{ fontSize: 11, color: C.ash, textTransform: "uppercase", letterSpacing: "0.06em" }}>{inputLabel}</label>
            {side === "sell" && (
              spendable == null ? <span style={{ color: C.ashDim, fontSize: 11.5, fontFamily: MONO }}>checking balance…</span>
              : spendable === 0 ? <span style={{ color: C.ashDim, fontSize: 11.5, fontFamily: MONO }}>nothing to sell</span>
              : <button onClick={() => setAmount(String(graduated ? spendable : toTokens(toSteps(spendable))))} style={{
                  background: "none", border: "none", color: C.jade, fontSize: 11.5, fontFamily: MONO, cursor: "pointer", padding: 0,
                }}>holding {fmtTokens(holdings)} · max</button>
            )}
            {!graduated && side === "buy" && <span style={{ fontSize: 11.5, color: C.ashDim, fontFamily: MONO }}>{fmtTokens(remainingTokens)} left</span>}
          </div>

          <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="0" inputMode="decimal" disabled={busy}
            style={{ width: "100%", boxSizing: "border-box", background: C.base, border: `1px solid ${C.line}`, borderRadius: 10,
              color: C.bone, fontSize: 22, fontFamily: MONO, padding: "13px 15px", outline: "none", letterSpacing: "-0.02em" }}
            onFocus={(e) => (e.target.style.borderColor = C.jadeDim)} onBlur={(e) => (e.target.style.borderColor = C.line)} />

          {presets.length > 0 && (
            <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
              {presets.map((v, i) => (
                <button key={v} onClick={() => setAmount(String(v))} disabled={busy} style={{
                  flex: 1, background: C.panel2, border: `1px solid ${C.line}`, color: C.ash, fontSize: 12, fontFamily: MONO,
                  padding: "6px 4px", borderRadius: 7, cursor: busy ? "default" : "pointer",
                }}>{side === "sell" ? (["25%", "50%", "75%", "Max"][i] || fmtTokens(v)) : graduated ? `${v}` : fmtTokens(v)}</button>
              ))}
            </div>
          )}

          {side === "sell" && split && (
            <div style={{ marginTop: 10, fontSize: 12, color: C.amber, lineHeight: 1.5 }}>
              Your {fmtTokens(holdings)} {t.ticker} are split across {pieces} holdings; one sale can use up to {fmtTokens(largest)}.{" "}
              <button onClick={doMerge} disabled={busy} style={{ background: "none", border: "none", color: C.jade, cursor: "pointer", padding: 0, fontSize: 12, fontWeight: 600 }}>
                Merge holdings
              </button>
            </div>
          )}

          {!graduated && numeric > 0 && numeric % TOKENS_PER_STEP !== 0 && (
            <div style={{ fontSize: 11.5, color: C.amber, marginTop: 8 }}>
              Rounds to {fmtTokens(toTokens(toSteps(numeric)))}, because curve trades settle in units of {fmtTokens(TOKENS_PER_STEP)} {t.ticker}.
            </div>
          )}

          {quote?.error ? (
            <div style={{ fontSize: 12.5, color: C.red, marginTop: 14 }}>{quote.error}</div>
          ) : quote ? (
            <div style={{ display: "grid", gap: 9, margin: "16px 0 4px" }}>
              {graduated && side === "sell" ? (
                <>
                  <Row k="You sell" v={`${fmtTokens(quote.tokensIn)} ${t.ticker}`} />
                  <Row k="You receive" v={`${fmtKas(quote.youReceive)} KAS`} accent />
                  <Row k="Pool fee (1%)" v={`${fmtKas(quote.fee)} KAS`} dim />
                  <Row k="Price impact" v={`${quote.priceImpact.toFixed(2)}%`} danger={Math.abs(quote.priceImpact) > 5} dim={Math.abs(quote.priceImpact) <= 5} />
                </>
              ) : graduated ? (
                <>
                  <Row k="You receive" v={`${fmtTokens(quote.youReceive)} ${t.ticker}`} accent />
                  <Row k="Pool fee (1%)" v={`${fmtKas(quote.fee)} KAS`} dim />
                  <Row k="Price impact" v={`${quote.priceImpact.toFixed(2)}%`} danger={Math.abs(quote.priceImpact) > 5} dim={Math.abs(quote.priceImpact) <= 5} />
                  <Row k="Total" v={`${fmtKas(quote.kasIn)} KAS`} />
                </>
              ) : side === "buy" ? (
                <>
                  <Row k="You receive" v={`${fmtTokens(quote.youReceive)} ${t.ticker}`} accent />
                  <Row k="Average price" v={`${fmtPricePerToken(quote.avgPrice)} KAS`} dim />
                  <Row k="Trading fee (1%)" v={`${fmtKas(quote.fee)} KAS`} dim />
                  {quote.burned > 0 && <Row k="Burned" v={`${fmtTokens(quote.burned)} ${t.ticker}`} dim />}
                  <Row k="Total cost" v={`${fmtKas(quote.total)} KAS`} />
                </>
              ) : (
                <>
                  <Row k="You sell" v={`${fmtTokens(quote.youSell)} ${t.ticker}`} />
                  <Row k="Curve refund" v={`${fmtKas(quote.released)} KAS`} dim />
                  <Row k="Trading fee (1%)" v={`${fmtKas(quote.fee)} KAS`} dim />
                  <Row k="You receive" v={`${fmtKas(quote.youReceive)} KAS`} accent />
                </>
              )}
              <div style={{ fontSize: 11.5, color: C.ashDim, lineHeight: 1.5, marginTop: 2 }}>
                Of the 1% fee: 40% goes to the token's creator, 50% to the protocol, and 10% buys back and burns this token.
              </div>
            </div>
          ) : null}

          {graduated && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "14px 0 4px" }}>
              <span style={{ fontSize: 12, color: C.ash }}>Max slippage</span>
              {[0.5, 1, 3].map((s) => (
                <button key={s} onClick={() => setSlippage(s)} style={{
                  fontSize: 12, fontWeight: 600, padding: "5px 12px", borderRadius: 20, border: "none", cursor: "pointer",
                  background: slippage === s ? C.jade : C.panel2, color: slippage === s ? C.base : C.ash,
                }}>{s}%</button>
              ))}
            </div>
          )}

          <button onClick={run} disabled={busy || !quote || !!quote?.error}
            style={{ ...btn(C.jadeLight, C.jadeDeep, busy || !quote || !!quote?.error), marginTop: 16 }}>
            {!wallet ? "Connect wallet" : busy ? "Waiting for your wallet…" : graduated ? "Swap" : side === "buy" ? `Buy ${t.ticker}` : `Sell ${t.ticker}`}
          </button>
          {!graduated && side === "buy" && wallet && !canSign() && (
            <div style={{ fontSize: 11.5, color: C.ashDim, marginTop: 8 }}>Your wallet pays by transfer to a one-time deposit address.</div>
          )}
        </>
      )}

      <StatusBanner state={status} onDismiss={() => setStatus({ kind: "idle" })} />

      {deposit && (
        <div style={{ marginTop: 12, padding: "12px 14px", background: "rgba(255,174,79,.07)", border: "1px solid rgba(255,174,79,.2)", borderRadius: 10, fontSize: 13 }}>
          {reclaimReady ? (
            <>
              <div style={{ color: C.ash, marginBottom: 8 }}>A deposit of yours was not used. You can take it back now.</div>
              <button onClick={doReclaim} disabled={busy} style={{ ...btn(C.amberLight, C.amberDeep, busy), padding: "10px 0" }}>Reclaim deposit</button>
            </>
          ) : (
            <div style={{ color: C.ash }}>Your deposit is safe: it can only complete your buy or return to you.{minsLeft > 0 && ` If unused, it can be reclaimed in ~${minsLeft} minute${minsLeft !== 1 ? "s" : ""}.`}</div>
          )}
        </div>
      )}

      <p style={{ fontSize: 11.5, color: C.ashDim, lineHeight: 1.55, marginTop: 14, marginBottom: 0 }}>
        Your wallet signs each trade; the covenant enforces price, fee and supply on chain. No admin key, no custody.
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
