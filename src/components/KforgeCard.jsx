import React, { useEffect, useState } from "react";
import { C } from "../ui";
import { TokenAvatar, RungLadder } from "./Bits";

// The KFORGE card, at the top of Home, Portfolio, Leaderboard and Analytics: a countdown to the launch,
// then the token's live figures once KFORGE_ID is set (its rung covenant id, filled in after launch).
export const KFORGE_LAUNCH_MS = Date.UTC(2026, 11, 1, 14, 0, 0); // 1 December 2026, 14:00 UTC = 9 AM New York
export const KFORGE_ID = "37a47b5951081ed72bc5cd8cd6d534e68940388866c3bb638e17aa3c0041f1e0"; // live since 1 December 2026, 14:00 UTC

// The site's own logo (the header's RungLadder), on a dark tile, so every logo on KForge is the same one.
function LogoTile({ size = 48 }) {
  return (
    <div style={{ width: size, height: size, borderRadius: size * 0.26, background: "#0E1513", border: `1px solid ${C.line}`,
      display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      <RungLadder progress={0.66} graduated size={Math.round(size * 0.6)} />
    </div>
  );
}

function left(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d > 0 ? `${d}d ${h}h` : `${h}h ${m}m`;
}
const kas = (sompi, dp = 0) => (Number(sompi || 0) / 1e8).toLocaleString(undefined, { maximumFractionDigits: dp });

export default function KforgeCard({ tokens = [], kasUsd = 0, onOpen }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(i); }, []);
  const amber = C.amber || "#FFAE4F";
  const t = KFORGE_ID ? tokens.find((x) => x.id === KFORGE_ID || x.rungCovId === KFORGE_ID) : null;
  const live = !!t;
  const box = {
    maxWidth: 1200, margin: "16px auto 4px", padding: "14px 18px", boxSizing: "border-box",
    display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap",
    background: "linear-gradient(90deg, rgba(0,207,155,0.10), rgba(255,174,79,0.10))",
    border: `1px solid ${C.line}`, borderRadius: 16,
  };
  const label = { fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: C.ash };
  return (
    <div style={{ padding: "0 16px" }}>
      <div style={box}>
        {live && t.image ? <TokenAvatar t={t} size={48} /> : <LogoTile size={48} />}
        <div style={{ flex: "1 1 220px", minWidth: 0 }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: C.bone, letterSpacing: "-0.02em" }}>
            $KFORGE <span style={{ fontSize: 12, fontWeight: 700, color: amber, border: `1px solid ${amber}`, borderRadius: 999, padding: "1px 8px", marginLeft: 6, verticalAlign: "middle" }}>Protocol token</span>
          </div>
          <div style={{ fontSize: 13, color: C.ash, marginTop: 2 }}>
            {live ? "Fair launch on the KForge curve. 10% of all trading fees buy back and burn it."
                  : "Fair launch on the KForge curve · 1 December, 9 AM New York"}
          </div>
        </div>
        {live ? (
          <>
            <div><div style={label}>Price / 1M</div><div style={{ fontSize: 15, fontWeight: 700, color: C.bone }}>{kas(t.pricePerLot, 2)} KAS</div></div>
            <div><div style={label}>24h</div><div style={{ fontSize: 15, fontWeight: 700, color: (t.change24h || 0) >= 0 ? C.jade : "#FF6B6B" }}>{(t.change24h || 0) >= 0 ? "+" : ""}{Number(t.change24h || 0).toFixed(1)}%</div></div>
            <div><div style={label}>Market cap</div><div style={{ fontSize: 15, fontWeight: 700, color: C.bone }}>{kas(t.marketCap)} KAS{kasUsd ? <span style={{ color: C.ash, fontWeight: 500 }}> · ${Math.round(Number(t.marketCap || 0) / 1e8 * kasUsd).toLocaleString()}</span> : null}</div></div>
            <button onClick={() => onOpen && onOpen(t)} style={{ padding: "10px 20px", borderRadius: 10, border: "none", background: C.jade, color: "#06120E", fontWeight: 800, fontSize: 14, cursor: "pointer" }}>Trade</button>
          </>
        ) : (
          <div style={{ textAlign: "right" }}>
            <div style={label}>{now < KFORGE_LAUNCH_MS ? "Launches in" : "Status"}</div>
            <div style={{ fontSize: 24, fontWeight: 900, color: amber, letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums" }}>
              {now < KFORGE_LAUNCH_MS ? left(KFORGE_LAUNCH_MS - now) : "Launching now"}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
