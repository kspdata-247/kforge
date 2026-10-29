import React, { useEffect, useState } from "react";
import { C, MONO } from "../ui";

const API = import.meta.env.VITE_API_BASE || (import.meta.env.VITE_NETWORK === "mainnet" ? "https://api.kforge.xyz" : "https://api-test.kforge.xyz");

const ord = (n) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const rankLabel = (t) => (t.from === t.to ? ord(t.from) : `${ord(t.from)}–${ord(t.to)}`);

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const iv = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(iv); }, []);
  return now;
}
function left(ms) {
  const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000);
  return d > 0 ? `${d}d ${h}h ${m}m` : h > 0 ? `${h}h ${m}m ${s}s` : `${m}m ${s}s`;
}

/**
 * A token's upcoming or live trading competition, shown near the top of its page so
 * traders see it straight away. The full standings live in the competition panel.
 */
export default function CompetitionBanner({ t }) {
  const [comp, setComp] = useState(null);
  const now = useNow();

  useEffect(() => {
    let dead = false;
    const load = () => fetch(`${API}/v6/competition/${t.rungCovId}`).then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!dead) setComp(d?.competition || null); }).catch(() => {});
    load();
    const iv = setInterval(() => { if (!document.hidden) load(); }, 30000);
    return () => { dead = true; clearInterval(iv); };
  }, [t.rungCovId]);

  if (!comp || comp.endsAt * 1000 <= now) return null;
  const pending = comp.startsAt * 1000 > now;
  const tiers = comp.tiers || [];
  const toStandings = () => document.getElementById("kf-competition")?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div style={{ background: C.panel, border: `1px solid ${C.amber}`, borderRadius: 16, overflow: "hidden", marginBottom: 16 }}>
      {comp.image && (
        <img src={`${API}/img/${comp.image}`} alt="" style={{ display: "block", width: "100%", maxHeight: 220, objectFit: "cover" }} />
      )}
      <div style={{ padding: "16px 20px", display: "flex", gap: 22, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ minWidth: 180 }}>
          <div style={{ fontSize: 11, color: C.amber, textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 700, marginBottom: 4 }}>
            Trading competition
          </div>
          <div style={{ fontSize: 13, color: C.ash }}>
            {pending ? "Starts in " : "Ends in "}
            <span style={{ fontFamily: MONO, fontWeight: 700, color: C.bone }}>{left((pending ? comp.startsAt : comp.endsAt) * 1000 - now)}</span>
            <span style={{ color: C.ashDim }}> · scored on {comp.metric === "volume" ? "volume" : "number of trades"}</span>
          </div>
        </div>
        <div style={{ flex: 1, display: "flex", gap: 18, flexWrap: "wrap" }}>
          {tiers.slice(0, 3).map((tier, i) => (
            <span key={i}>
              <span style={{ display: "block", fontSize: 11, color: C.ashDim }}>{rankLabel(tier)}</span>
              <span style={{ fontSize: 14, fontWeight: 700, color: C.amber, fontFamily: MONO }}>{tier.prize}</span>
            </span>
          ))}
          {tiers.length > 3 && <span style={{ alignSelf: "flex-end", fontSize: 12, color: C.ashDim }}>+ more places</span>}
        </div>
        <button onClick={toStandings} style={{
          padding: "9px 16px", borderRadius: 9, border: "none", cursor: "pointer", fontSize: 13, fontWeight: 700,
          color: C.base, background: `linear-gradient(180deg,${C.amberLight},${C.amberDeep})`,
        }}>See standings</button>
      </div>
    </div>
  );
}
