import { signTransaction, canSignTransactions } from "./wallet.js";
import React, { useState, useEffect, useRef } from "react";

/* KForge launch modal — token image (uploaded to the KForge API) + optional socials.
   If no image is chosen, the token falls back to the rung-ladder mark on display.
   Colors match the app palette (sampled from the logo). */

const C = {
  base: "#0D1311", panel: "#111917", panel2: "#0F1614", line: "#1E2A26",
  jade: "#00CF9B", jadeLight: "#00D4A0", jadeDeep: "#00BC8B", jadeDim: "#0B3027",
  amber: "#FFAE4F", amberLight: "#FFB958", amberDeep: "#FFA345", amberDim: "#3A2A12",
  bone: "#E8E4D8", ash: "#7C8783", ashDim: "#4A544F",
};

// mini rung-ladder used as the default avatar when no image is uploaded
function LadderMark({ size = 72 }) {
  const tile = size * 0.355, step = tile * 0.93;
  const pos = (i) => ({ x: i * step, y: (3 - i) * step });
  const total = tile + 3 * step;
  return (
    <svg width={size} height={size} viewBox={`-4 -4 ${total + 8} ${total + 8}`}>
      <defs>
        <linearGradient id="lj" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor={C.jadeDeep} /><stop offset="1" stopColor={C.jadeLight} />
        </linearGradient>
        <linearGradient id="la" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor={C.amberDeep} /><stop offset="1" stopColor={C.amberLight} />
        </linearGradient>
      </defs>
      {[0, 1, 2].map((i) => {
        const p = pos(i);
        return <rect key={i} x={p.x} y={p.y} width={tile} height={tile} rx={tile * 0.26} fill="url(#lj)" opacity={0.9} />;
      })}
      <rect x={pos(3).x} y={pos(3).y} width={tile} height={tile} rx={tile * 0.26} fill="url(#la)" />
    </svg>
  );
}

function Field({ label, value, onChange, placeholder, mono, area, optional, required }) {
  const P = area ? "textarea" : "input";
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={{ fontSize: 11, color: C.ash, textTransform: "uppercase", letterSpacing: "0.06em" }}>
        {label}{required && <span style={{ color: C.jade }}> *</span>}{optional && <span style={{ color: C.ashDim, textTransform: "none", letterSpacing: 0 }}> · optional</span>}
      </label>
      <P value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        rows={area ? 3 : undefined}
        style={{
          width: "100%", boxSizing: "border-box", marginTop: 6, background: C.base,
          border: `1px solid ${C.line}`, borderRadius: 9, color: C.bone, fontSize: 15,
          padding: "11px 13px", outline: "none", resize: "none",
          fontFamily: mono ? "'JetBrains Mono',monospace" : "inherit",
        }}
        onFocus={(e) => (e.target.style.borderColor = C.jadeDim)}
        onBlur={(e) => (e.target.style.borderColor = C.line)} />
    </div>
  );
}

function Row({ k, v, dim }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
      <span style={{ fontSize: 13, color: dim ? C.ashDim : C.ash }}>{k}</span>
      <span style={{ fontSize: 13.5, fontFamily: "'JetBrains Mono',monospace", color: dim ? C.ashDim : C.bone, textAlign: "right" }}>{v}</span>
    </div>
  );
}

export default function LaunchModal({ onClose, wallet, onConnect, apiBase, onLaunched }) {
  const [status, setStatus] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [name, setName] = useState("");
  const [ticker, setTicker] = useState("");
  const [desc, setDesc] = useState("");
  const [avatar, setAvatar] = useState(null);       // { preview, cid?, uploading? }
  const [initialBuy, setInitialBuy] = useState(0);        // creator's buy at launch, in curve steps (max 32 = 5% of the curve)
  const [curveParams, setCurveParams] = useState(null);   // { base, slope } for the cost estimate
  useEffect(() => {
    if (!apiBase) return;
    fetch(`${apiBase}/v6/tokens`).then((r) => (r.ok ? r.json() : [])).then((l) => { if (l && l[0]) setCurveParams({ base: l[0].base, slope: l[0].slope }); }).catch(() => {});
  }, []);
  const buyCostKas = curveParams && initialBuy > 0
    ? (initialBuy * curveParams.base + curveParams.slope * (initialBuy * (initialBuy - 1)) / 2) / 1e8 : 0;
  const [x, setX] = useState("");
  const [tg, setTg] = useState("");
  const [web, setWeb] = useState("");
  const [creatorWallet, setCreatorWallet] = useState("");
  const [busy, setBusy] = useState(false);
  React.useEffect(() => { if (wallet && !creatorWallet) setCreatorWallet(wallet); }, [wallet]);
  const fileRef = useRef(null);

  // a picked-but-unuploaded image must not be silently dropped: block until it resolves.
  const imgBlocked = !!avatar && !avatar.cid;
  const imgReady = !!avatar?.cid;
  const valid = name.trim().length >= 2 && ticker.trim().length >= 1 && /^kaspa(test)?:/.test(creatorWallet.trim()) && !imgBlocked && imgReady;
  const otherWallet = !!wallet && !!creatorWallet.trim() && creatorWallet.trim() !== wallet;

  async function onPickFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { alert("Please choose an image."); return; }
    if (file.size > 5 * 1024 * 1024) { alert("Image must be under 5 MB."); return; }
    const preview = URL.createObjectURL(file);
    setAvatar({ preview, uploading: !!apiBase });

    // upload to the KForge API. If no API, keep preview only.
    if (apiBase) {
      try {
        const fd = new FormData();
        fd.append("file", file);
        const r = await fetch(`${apiBase}/upload/avatar`, { method: "POST", body: fd });
        if (!r.ok) throw new Error(await r.text());
        const { cid } = await r.json();
        setAvatar({ preview, cid, uploading: false });
      } catch (err) {
        console.warn("avatar upload failed:", err);
        setAvatar({ preview, uploading: false, error: String(err?.message || err) });
      }
    }
  }

  async function launch() {
    if (!apiBase) { setStatus("API not configured"); return; }
    if (!wallet) { onConnect && onConnect(); return; }
    if (!canSignTransactions()) { setErrorMsg("Your wallet can't sign this transaction. Connect KasWare or Kaspire."); return; }
    setBusy(true);
    setErrorMsg("");
    const post = async (path, body) => {
      const r = await fetch(`${apiBase}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const text = await r.text();
      let j = null; try { j = JSON.parse(text); } catch {}
      if (!r.ok) throw new Error((j && j.error) || text || `${path} ${r.status}`);
      return j;
    };
    const sign = (txJson, indexes) => signTransaction(txJson, indexes);
    // KasWare checks every input against the network before signing, so a transaction that spends a
    // just-sent one is signed only once the network has it (short wait, then a few retries)
    const pause = (ms) => new Promise((r) => setTimeout(r, ms));
    const signWhenReady = async (txJson, indexes) => {
      await pause(2500);
      for (let i = 0; ; i++) {
        try { return await sign(txJson, indexes); }
        catch (e) {
          const m = String(e?.message || e);
          if (i < 4 && /unspent|not found|missing|unknown input/i.test(m)) {
            setStatus("Waiting for the network to confirm the previous step…");
            await pause(2500);
            continue;
          }
          throw e;
        }
      }
    };
    try {
      setStatus("Preparing your launch…");
      const p = await post("/v6/launch/prepare", {
        name: name.trim(), ticker: ticker.trim(), desc: desc.trim(),
        image: avatar?.cid || "", x: x.trim(), tg: tg.trim(), web: web.trim(),
        creatorWallet: creatorWallet.trim(), funder: wallet, initialBuy: Number(initialBuy) || 0,
      });
      setStatus(`Approve 1 of ${p.initialBuy ? 3 : 2} in your wallet…`);
      const s1 = await sign(p.tokenGenesis.txJson, p.tokenGenesis.inputIndexes);
      setStatus("Sending your token to the network…");
      await post("/v6/launch/submit", { id: p.id, signedTokenGenesis: s1 });
      setStatus(`Approve 2 of ${p.initialBuy ? 3 : 2} in your wallet…`);
      const s2 = await signWhenReady(p.curveGenesis.txJson, p.curveGenesis.inputIndexes);
      let s3 = "";
      if (p.initialBuy) {
        setStatus("Sending the curve to the network…");
        await post("/v6/launch/submit", { id: p.id, signedTokenGenesis: s1, signedCurveGenesis: s2 });
        setStatus("Approve 3 of 3 in your wallet: your launch buy…");
        s3 = await signWhenReady(p.initialBuy.txJson, p.initialBuy.inputIndexes);
      }
      const r = await post("/v6/launch/submit", { id: p.id, signedTokenGenesis: s1, signedCurveGenesis: s2, signedInitialBuy: s3 });
      const started = Date.now();
      while (Date.now() - started < 90000) {
        setStatus(`Listing your token… (${Math.floor((Date.now() - started) / 1000)}s)`);
        const ok = await fetch(`${apiBase}/v6/tokens/${r.rungCovId}`).then((x) => x.ok).catch(() => false);
        if (ok) { setStatus("Launched!"); setBusy(false); onLaunched && onLaunched(r.rungCovId); onClose(); return; }
        await new Promise((res) => setTimeout(res, 2000));
      }
      throw new Error("Your token was submitted but is taking a while to appear. It will show up in the list shortly.");
    } catch (e) {
      const m = String(e?.message || e);
      setErrorMsg(/user rejected|denied|cancel/i.test(m) ? "You cancelled the wallet request." : m);
      setStatus("");
      setBusy(false);
    }
  }

  return (
    <div onClick={onClose} style={{
      position: "fixed", inset: 0, background: "rgba(3,6,5,.8)", backdropFilter: "blur(6px)",
      display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 24, overflowY: "auto",
    }}>
      <div onClick={(e) => e.stopPropagation()} style={{
        background: C.panel, border: `1px solid ${C.line}`, borderRadius: 20, padding: 30,
        width: 480, maxWidth: "100%", margin: "auto",
      }}>
        <h2 style={{ fontSize: 22, fontWeight: 800, color: C.bone, margin: "0 0 6px" }}>Forge a token</h2>
        <p style={{ fontSize: 13.5, color: C.ash, lineHeight: 1.55, marginBottom: 22 }}>
          A fair launch on an open bonding curve. No pre-mine and no allocation: you buy on the same
          curve as everyone else. The supply is fixed at launch and nobody can ever mint more.
        </p>

        {/* token image */}
        <div style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 20 }}>
          <button onClick={() => fileRef.current?.click()} style={{
            width: 72, height: 72, borderRadius: 16, border: `1px dashed ${avatar ? "transparent" : C.line}`,
            background: C.base, cursor: "pointer", padding: 0, overflow: "hidden",
            display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, position: "relative",
          }}>
            {avatar
              ? <img src={avatar.preview} alt="avatar" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              : <span style={{ fontSize: 26, color: "#4A544F", fontWeight: 300 }}>+</span>}
            {avatar?.uploading && (
              <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,.55)", display: "flex",
                alignItems: "center", justifyContent: "center", fontSize: 10, color: C.jade }}>uploading…</div>
            )}
          </button>
          <div>
            <div style={{ fontSize: 13.5, fontWeight: 600, color: C.bone }}>Token image</div>
            <div style={{ fontSize: 12, color: C.ash, marginTop: 2, lineHeight: 1.5 }}>
              {avatar?.cid ? "Uploaded ✓" : avatar?.error ? "Upload failed. Retry, or remove the image"
                : "Required. PNG, JPEG, GIF or WebP, up to 5 MB."}
            </div>
            <button onClick={() => fileRef.current?.click()} style={{
              marginTop: 8, background: "none", border: `1px solid ${C.line}`, color: C.bone,
              fontSize: 12.5, padding: "6px 12px", borderRadius: 8, cursor: "pointer",
            }}>{avatar ? "Change image" : "Upload image"}</button>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={onPickFile} style={{ display: "none" }} />
          </div>
        </div>

        <Field label="Name" value={name} onChange={(v) => setName(v.slice(0, 32))} placeholder="" required />
        <Field label="Ticker" value={ticker} onChange={(v) => setTicker(v.toUpperCase().slice(0, 6))} placeholder="" mono required />
        <Field label="Description" value={desc} onChange={setDesc} placeholder="" area optional />

        {/* socials — all optional */}
        <div style={{ fontSize: 11, color: C.ash, textTransform: "uppercase", letterSpacing: "0.06em", margin: "6px 0 10px" }}>
          Socials <span style={{ color: C.ashDim, textTransform: "none", letterSpacing: 0 }}>· all optional</span>
        </div>
        <Field label="X (Twitter)" value={x} onChange={setX} placeholder="https://x.com/…" mono />
        <Field label="Telegram" value={tg} onChange={setTg} placeholder="https://t.me/…" mono />
        <div style={{ marginTop: 2 }}>
          <div style={{ fontSize: 11, color: C.ash, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>Buy at launch (optional)</div>
          <div style={{ display: "flex", gap: 6 }}>
            {[[0, "None"], [6, "1%"], [13, "2%"], [19, "3%"], [26, "4%"], [32, "5%"]].map(([s, l]) => (
              <button key={s} type="button" onClick={() => setInitialBuy(s)} disabled={busy} style={{
                flex: 1, padding: "7px 0", borderRadius: 8, fontSize: 12, cursor: busy ? "default" : "pointer", fontFamily: "inherit",
                border: `1px solid ${initialBuy === s ? C.jade : C.line}`, background: initialBuy === s ? C.jadeDim : "transparent",
                color: initialBuy === s ? C.jade : C.ash,
              }}>{l}</button>
            ))}
          </div>
          <div style={{ fontSize: 11.5, color: C.ashDim, marginTop: 6, lineHeight: 1.5 }}>
            {initialBuy > 0
              ? `Buys ${initialBuy}M tokens (${(initialBuy / 6.5).toFixed(1)}% of the curve, ${(initialBuy / 10).toFixed(1)}% of the supply) right after your launch${buyCostKas ? `, about ${buyCostKas.toFixed(2)} KAS plus the 1% fee` : ""}. Your token will show "Creator bought ${(initialBuy / 10).toFixed(1)}% of the supply at launch".`
              : "Up to 5% of the curve, at the same price any buyer pays, shown openly on your token."}
          </div>
        </div>
        <Field label="Website" value={web} onChange={setWeb} placeholder="https://…" mono />

        <div style={{ marginTop: 10, marginBottom: 4, fontSize: 11, color: C.ash, textTransform: "uppercase", letterSpacing: "0.06em" }}>Your creator fees</div>
        <Field label="Fee wallet" value={creatorWallet} onChange={setCreatorWallet} placeholder="kaspa:… address" mono required />
        <div style={{ fontSize: 12, color: C.ash, marginTop: -6, marginBottom: 12, lineHeight: 1.55 }}>
          The wallet that receives your <span style={{ color: C.jade, fontWeight: 600 }}>40% of every trading fee</span>, on the curve
          and in the pool. It can be your connected wallet or any other Kaspa address.
          Fees are paid out automatically whenever at least 10 KAS has built up.
          {" "}<span style={{ color: C.amber }}>It is written into the token's contracts and can never be changed.</span>
        </div>
        {otherWallet && (
          <div style={{ fontSize: 12, color: C.amber, background: "rgba(58,42,18,.35)", border: `1px solid ${C.amberDim}`,
            borderRadius: 9, padding: "8px 11px", marginBottom: 12, lineHeight: 1.5 }}>
            This is not your connected wallet. Double-check the address: fees sent to a wallet you do not control cannot be recovered.
          </div>
        )}

        <div style={{ background: C.panel2, borderRadius: 10, padding: 14, margin: "10px 0 20px", display: "grid", gap: 8 }}>
          <Row k="Forge cost" v="free · you pay the network fee" dim />
          <Row k="Supply" v="1B fixed · 650M curve / 350M pool" dim />
          <Row k="Graduation" v={`at 650M sold, ~${import.meta.env.VITE_NETWORK === "mainnet" ? "73,600" : "7,360"} KAS raised`} dim />
          <Row k="Trading fee" v="1% of every trade, on the curve and in the pool" dim />
          <Row k="  ↳ to you" v="40%" dim />
          <Row k="  ↳ to the protocol" v="40%" dim />
          <Row k="  ↳ buyback" v="10%, buys your token from its pool and burns it" dim />
          <Row k="  ↳ $KFORGE buyback" v="10%, reserved to buy back and burn $KFORGE" dim />
          <Row k="Burned" v="1 in 100 tokens bought on the curve" dim />
        </div>

        <button onClick={launch} disabled={(wallet && !valid) || busy || avatar?.uploading} style={{
          width: "100%", padding: 14, borderRadius: 11, border: "none",
          cursor: valid && !busy && !avatar?.uploading ? "pointer" : "default",
          fontWeight: 700, fontSize: 15, color: C.base,
          background: valid ? `linear-gradient(180deg,${C.amberLight},${C.amberDeep})` : C.ashDim,
          boxShadow: valid ? `0 0 24px ${C.amberDim}` : "none",
        }}>
          {!wallet ? "Connect wallet" : busy ? (status || "Forging…") : avatar?.uploading ? "Uploading image…" : avatar?.error ? "Fix the image to continue" : "Launch on curve"}
        </button>
        {errorMsg && <div style={{color:"#ff6b6b",marginTop:8,fontSize:13}}>{errorMsg}</div>}
      </div>
    </div>
  );
}
