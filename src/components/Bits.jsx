import React, { useState } from "react";
import { C, MONO, EXPLORER_TX, shortHash } from "../ui";
import { API_BASE } from "../api";

/* ---------------------------- Rung ladder --------------------------------- */
export function RungLadder({ progress = 0, graduated = false, size = 26 }) {
  const rungs = [0, 1, 2, 3];
  // Four tiles at the old step put the top one at y = -0.083 * size, so it was
  // clipped by the viewBox. Scaled so the stack fits exactly.
  const tile = size * 0.32;
  const step = tile * 0.93;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ display: "block" }}>
      {rungs.map((i) => {
        const filled = graduated || progress >= (i + 1) / 4;
        const top = i === 3;
        const color = top && (graduated || progress >= 1) ? C.amber : filled ? C.jade : C.line;
        return (
          <rect
            key={i}
            x={i * step * 0.62}
            y={size - tile - i * step * 0.72}
            width={tile}
            height={tile}
            rx={tile * 0.28}
            fill={color}
            opacity={filled ? 1 : 0.55}
          />
        );
      })}
    </svg>
  );
}

/* ---------------------------- Token avatar -------------------------------- */
export function TokenAvatar({ t, size = 44, radius }) {
  const [failed, setFailed] = useState(false);
  const src = !t?.image
    ? null
    : t.image.startsWith("ipfs://")
    ? `https://ipfs.io/ipfs/${t.image.slice(7)}`
    : t.image.startsWith("http")
    ? t.image
    : `${API_BASE}/img/${t.image}`;
  const r = radius ?? size * 0.24;
  // agent tokens without an image (or whose image fails to load): their ticker, in KForge's teal-to-orange gradient
  if (t?.agent && (!src || failed)) {
    const tick = "$" + String(t.ticker || "?").toUpperCase().slice(0, 7);
    const fs = tick.length <= 3 ? 36 : tick.length === 4 ? 29 : tick.length === 5 ? 24 : tick.length <= 7 ? 19 : 16;
    return (
      <div style={{ width: size, height: size, borderRadius: r, overflow: "hidden", flexShrink: 0, border: `1px solid ${C.line}`, background: C.panel2 }}>
        <svg viewBox="0 0 100 100" width="100%" height="100%" role="img" aria-label={t.name || tick}>
          <defs>
            <linearGradient id="kforge-ticker" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={C.jade || "#10b981"} />
              <stop offset="1" stopColor={C.amber || "#f5a524"} />
            </linearGradient>
          </defs>
          <rect width="100" height="100" fill={C.panel2 || "#121816"} />
          <text x="50" y="50" textAnchor="middle" dominantBaseline="central" fontFamily="inherit" fontWeight="800"
            fontSize={fs} letterSpacing="-0.5" fill="url(#kforge-ticker)">{tick}</text>
        </svg>
      </div>
    );
  }
  return (
    <div
      style={{
        width: size, height: size, borderRadius: r, overflow: "hidden", flexShrink: 0,
        border: `1px solid ${C.line}`, background: C.panel2,
        display: "flex", alignItems: "center", justifyContent: "center",
      }}
    >
      <img
        src={src && !failed ? src : "/default-token.png"}
        alt={t?.name || "token"}
        onError={() => setFailed(true)}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
    </div>
  );
}

/* ---------------------------- Key/value row ------------------------------- */
export function Row({ k, v, dim, accent, danger, mono = true }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
      <span style={{ fontSize: 13, color: dim ? C.ashDim : C.ash }}>{k}</span>
      <span style={{
        fontSize: 13.5, fontFamily: mono ? MONO : "inherit", textAlign: "right",
        fontWeight: accent ? 700 : 500,
        color: danger ? C.red : accent ? C.jade : dim ? C.ashDim : C.bone,
      }}>{v}</span>
    </div>
  );
}

/* ---------------------------- Stat tile ----------------------------------- */
export function Stat({ label, value, sub, accent }) {
  return (
    <div style={{ background: C.panel2, border: `1px solid ${C.line}`, borderRadius: 12, padding: "14px 16px" }}>
      <div style={{ fontSize: 11, color: C.ash, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>
        {label}
      </div>
      <div style={{ fontSize: 18, fontWeight: 700, fontFamily: MONO, color: accent ? C.jade : C.bone, letterSpacing: "-0.02em" }}>
        {value}
      </div>
      {sub && <div style={{ fontSize: 11.5, color: C.ashDim, marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

/* ---------------------------- Copy button --------------------------------- */
export function CopyButton({ text, label }) {
  const [done, setDone] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard?.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1400);
      }}
      title={text}
      style={{
        background: "none", border: `1px solid ${C.line}`, color: done ? C.jade : C.ash,
        fontSize: 11.5, fontFamily: MONO, padding: "4px 9px", borderRadius: 7, cursor: "pointer",
      }}
    >
      {done ? "copied ✓" : label || shortHash(text)}
    </button>
  );
}

/* ---------------------------- Status banner -------------------------------
   The single most important piece of this rebuild. Every action reports a
   real state here: pending (with the step it is on), confirmed (with a
   clickable txid), or failed (with the ACTUAL error, never swallowed).
--------------------------------------------------------------------------- */
export function StatusBanner({ state, onDismiss }) {
  if (!state || state.kind === "idle") return null;
  const pending = state.kind === "pending";
  const ok = state.kind === "done";
  const bg = ok ? C.jadeDim : pending ? C.panel2 : C.redDim;
  const fg = ok ? C.jade : pending ? C.bone : C.red;
  const border = ok ? C.jade : pending ? C.line : C.red;
  return (
    <div style={{
      marginTop: 14, background: bg, border: `1px solid ${border}`, borderRadius: 11,
      padding: "12px 14px", display: "flex", alignItems: "flex-start", gap: 10,
    }}>
      {pending && <Spinner />}
      {ok && <span style={{ color: C.jade, fontSize: 15, lineHeight: "18px" }}>✓</span>}
      {state.kind === "error" && <span style={{ color: C.red, fontSize: 15, lineHeight: "18px" }}>✕</span>}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13.5, color: fg, fontWeight: 600 }}>{state.message}</div>
        {state.detail && (
          <div style={{ fontSize: 12, color: C.ash, marginTop: 4, wordBreak: "break-word" }}>{state.detail}</div>
        )}
        {state.txid && (
          <a href={EXPLORER_TX + state.txid} target="_blank" rel="noreferrer"
            style={{ fontSize: 12, color: C.jade, fontFamily: MONO, marginTop: 6, display: "inline-block" }}>
            {shortHash(state.txid)} ↗
          </a>
        )}
      </div>
      {!pending && onDismiss && (
        <button onClick={onDismiss} style={{
          background: "none", border: "none", color: C.ash, cursor: "pointer", fontSize: 14, lineHeight: "18px",
        }}>✕</button>
      )}
    </div>
  );
}

export function Spinner({ size = 14 }) {
  return (
    <>
      <style>{`@keyframes kfspin{to{transform:rotate(360deg)}}`}</style>
      <span style={{
        width: size, height: size, borderRadius: "50%", flexShrink: 0, marginTop: 2,
        border: `2px solid ${C.line}`, borderTopColor: C.jade,
        display: "inline-block", animation: "kfspin .7s linear infinite",
      }} />
    </>
  );
}

/* ---------------------------- Phase pill ---------------------------------- */
export function PhasePill({ phase, sold, curveSupply }) {
  const graduated = phase === "Graduated";
  const terminal = !graduated && sold >= curveSupply;
  const [label, fg, bg] = graduated
    ? ["Pool", C.amber, C.amberDim]
    : terminal
    ? ["Ready", C.amber, C.amberDim]
    : ["Curve", C.jade, C.jadeDim];
  return (
    <span style={{
      fontSize: 11, fontWeight: 700, color: fg, background: bg,
      padding: "3px 9px", borderRadius: 6, letterSpacing: "0.02em", whiteSpace: "nowrap",
    }}>{label}</span>
  );
}

/* ---------------------------- Progress bar -------------------------------- */
export function ProgressBar({ value, height = 6 }) {
  const pct = Math.round((value || 0) * 100);
  const full = pct >= 100;
  return (
    <div style={{ width: "100%", height, background: C.line, borderRadius: height, overflow: "hidden" }}>
      <div style={{
        width: `${pct}%`, height: "100%", borderRadius: height,
        background: full ? `linear-gradient(90deg,${C.jade},${C.amber})` : C.jade,
        transition: "width .4s ease",
      }} />
    </div>
  );
}


/** 24h price change: green up, red down, grey flat, a dash without trades. */
export function Change({ v }) {
  if (typeof v !== "number") return <span style={{ color: C.ashDim, fontSize: 11.5 }}>—</span>;
  const up = v > 0, flat = v === 0;
  return (
    <span style={{ fontSize: 11.5, fontFamily: "'JetBrains Mono',monospace", fontWeight: 600, color: flat ? C.ash : up ? C.jade : C.red }}>
      {up ? "+" : ""}{v.toFixed(1)}%
    </span>
  );
}
