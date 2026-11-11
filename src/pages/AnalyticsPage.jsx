import React, { useEffect, useState } from "react";
import { C, MONO, fmtKas, fmtUsd, fmtTokens } from "../ui";
import { API_BASE } from "../api";
import PageShell from "./PageShell.jsx";

/* Protocol analytics from /v6/analytics (amounts in sompi). Until v6 tokens exist, the headline
   cards fall back to the pre-v6 testnet totals (/stats), clearly labelled. */

const pct = (x) => `${((x || 0) * 100).toFixed(1)}%`;

function Kas({ v, usd, big }) {
  const u = fmtUsd(v || 0, usd);
  return (
    <div>
      <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: big ? 22 : 15, color: C.bone }}>{fmtKas(v || 0, 0)} <span style={{ fontSize: big ? 13 : 11, color: C.ash }}>KAS</span></div>
      {u && <div style={{ fontSize: 12, color: C.ash, marginTop: 2 }}>{u}</div>}
    </div>
  );
}

function Card({ label, children, accent }) {
  return (
    <div style={{ background: C.panel, border: `1px solid ${accent ? C.jadeDim : C.line}`, borderRadius: 12, padding: "16px 18px" }}>
      <div style={{ fontSize: 12, color: C.ash, marginBottom: 6 }}>{label}</div>
      {children}
    </div>
  );
}

function Section({ title, note, children }) {
  return (
    <section style={{ marginTop: 34 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
        <h2 style={{ fontSize: 18, fontWeight: 800, color: C.bone, margin: 0, letterSpacing: "-0.02em" }}>{title}</h2>
        {note && <span style={{ fontSize: 12.5, color: C.ashDim }}>{note}</span>}
      </div>
      <div style={{ marginTop: 14 }}>{children}</div>
    </section>
  );
}

const grid = (min) => ({ display: "grid", gridTemplateColumns: `repeat(auto-fit,minmax(${min}px,1fr))`, gap: 12 });

/* Stacked daily bars: series = [{key, color, label}] over days[]. */
function Bars({ days, series, usd }) {
  const totals = days.map((d) => series.reduce((s, x) => s + (d[x.key] || 0), 0));
  const max = Math.max(1, ...totals);
  const empty = totals.every((t) => t === 0);
  const W = 600, H = 150, bw = W / Math.max(1, days.length);
  return (
    <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 12, padding: 16 }}>
      <div style={{ display: "flex", gap: 14, fontSize: 12, color: C.ash, marginBottom: 8, flexWrap: "wrap" }}>
        {series.map((s) => <span key={s.key}><span style={{ display: "inline-block", width: 9, height: 9, borderRadius: 2, background: s.color, marginRight: 6 }} />{s.label}</span>)}
        <span style={{ marginLeft: "auto" }}>30-day total {fmtKas(totals.reduce((a, b) => a + b, 0), 0)} KAS{fmtUsd(totals.reduce((a, b) => a + b, 0), usd) ? ` · ${fmtUsd(totals.reduce((a, b) => a + b, 0), usd)}` : ""}</span>
      </div>
      {empty ? (
        <div style={{ height: H, display: "flex", alignItems: "center", justifyContent: "center", color: C.ashDim, fontSize: 13 }}>No activity in the last 30 days yet</div>
      ) : (
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: H, display: "block" }} preserveAspectRatio="none">
          {days.map((d, i) => {
            let y = H;
            return series.map((s) => {
              const h = ((d[s.key] || 0) / max) * (H - 4);
              y -= h;
              return <rect key={`${i}-${s.key}`} x={i * bw + 1} y={y} width={Math.max(1, bw - 2)} height={h} fill={s.color} rx={1.5}><title>{new Date(d.day).toLocaleDateString()} · {s.label}: {fmtKas(d[s.key] || 0, 0)} KAS</title></rect>;
            });
          })}
        </svg>
      )}
    </div>
  );
}

function Progress({ v }) {
  return (
    <div style={{ height: 6, background: C.base, borderRadius: 3, overflow: "hidden", minWidth: 80 }}>
      <div style={{ width: pct(Math.min(1, v)), height: "100%", background: `linear-gradient(90deg,${C.jadeDeep},${C.amber})` }} />
    </div>
  );
}

const TABS = [
  ["volume24h", "Top 24h volume"], ["marketCap", "Market cap"], ["holders", "Holders"], ["progress", "Closest to graduation"],
];

export default function AnalyticsPage({ scope = "creators", kasUsd }) {
  // token links use the app's own hash routing, so no extra wiring in App.jsx
  const openToken = (id) => { window.location.hash = `#/token/${id}`; window.scrollTo(0, 0); };
  const [a, setA] = useState(null);
  const legacy = null; // the pre-v6 fallback is gone: real tokens exist on the new contracts
  const [err, setErr] = useState("");
  const [period, setPeriod] = useState("h24");
  const [tab, setTab] = useState("volume24h");

  useEffect(() => {
    let alive = true;
    const load = () => {
      fetch(`${API_BASE}/v6/analytics${scope === "creators" ? "" : `?scope=${scope}`}`).then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((j) => { if (alive) { setA(j); setErr(""); } }).catch(() => alive && setErr("Analytics are unavailable right now."));
    };
    load();
    const iv = setInterval(() => { if (!document.hidden) load(); }, 30000);
    return () => { alive = false; clearInterval(iv); };
  }, [scope]);

  const usd = kasUsd;
  const hasV6 = !!a && a.overview.tokens > 0;
  const o = a?.overview || {};
  const w = a?.windows?.[period] || {};
  const h24 = a?.windows?.h24 || {};
  const f = a?.fees || {};
  const b = a?.buybacks || {};
  const burned = a?.burned || {};

  let rows = (a?.tokens || []).slice();
  if (tab === "progress") rows = rows.filter((t) => t.phase === "curve");
  rows.sort((x, y) => (y[tab] || 0) - (x[tab] || 0));
  rows = rows.slice(0, 10);

  const pill = (on) => ({ fontSize: 12.5, padding: "5px 12px", borderRadius: 20, cursor: "pointer", border: `1px solid ${on ? C.jadeDim : C.line}`,
    background: on ? C.jadeDim : "none", color: on ? C.jadeLight : C.ash });

  return (
    <PageShell wide kicker="Analytics" title="Protocol analytics"
      lede="Everything here is read from the Kaspa network: every launch, trade, fee payout, buyback and burn, as the covenants recorded it.">
      {err && <div style={{ color: C.amber, fontSize: 13.5, marginBottom: 12 }}>{err}</div>}

      {/* headline */}
      {hasV6 || !legacy ? (
        <div style={grid(190)}>
          <Card label="Total value locked" accent><Kas v={o.tvl} usd={usd} big /></Card>
          <Card label="Pool liquidity"><Kas v={o.poolLiquidity} usd={usd} big /></Card>
          <Card label="Locked in curves"><Kas v={o.curveLocked} usd={usd} big /></Card>
          <Card label="Volume 24h"><Kas v={h24.volume} usd={usd} big /><div style={{ fontSize: 12, color: C.ash, marginTop: 4 }}>{h24.trades || 0} trades</div></Card>
          <Card label="Fees 24h"><Kas v={h24.fees} usd={usd} big /></Card>
          <Card label="Tokens">
            <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 22, color: C.bone }}>{o.tokens || 0}</div>
            <div style={{ fontSize: 12, color: C.ash, marginTop: 2 }}>{o.graduated || 0} graduated · {pct(o.graduationRate)}</div>
          </Card>
        </div>
      ) : (
        <>
          <div style={grid(190)}>
            <Card label="Pool liquidity" accent><Kas v={legacy.poolLiquidityKas} usd={usd} big /></Card>
            <Card label="Locked in curves"><Kas v={legacy.curveLockedKas} usd={usd} big /></Card>
            <Card label="Volume 24h"><Kas v={legacy.volume24hKas} usd={usd} big /><div style={{ fontSize: 12, color: C.ash, marginTop: 4 }}>{legacy.trades24h || 0} trades</div></Card>
            <Card label="Tokens">
              <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 22, color: C.bone }}>{legacy.tokens ?? 0}</div>
              <div style={{ fontSize: 12, color: C.ash, marginTop: 2 }}>{legacy.graduated ?? 0} graduated</div>
            </Card>
          </div>
        </>
      )}

      <Section title="Total value locked" note="hourly, last 30 days">
        <TvlChart points={o.tvlHistory || []} />
      </Section>

      <Section title="Activity" note="by period">
        <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
          {[["h24", "24h"], ["d7", "7 days"], ["d30", "30 days"], ["all", "All time"]].map(([k, l]) => <button key={k} onClick={() => setPeriod(k)} style={pill(period === k)}>{l}</button>)}
        </div>
        <div style={grid(170)}>
          <Card label="Volume"><Kas v={w.volume} usd={usd} /></Card>
          <Card label="Curve volume"><Kas v={w.curveVolume} usd={usd} /></Card>
          <Card label="Pool volume"><Kas v={w.poolVolume} usd={usd} /></Card>
          <Card label="Fees generated"><Kas v={w.fees} usd={usd} /></Card>
          <Card label="Trades"><div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 15, color: C.bone }}>{w.trades || 0}</div><div style={{ fontSize: 12, color: C.ash, marginTop: 2 }}>{w.curveTrades || 0} curve · {w.poolTrades || 0} pool</div></Card>
          <Card label="Launches · graduations"><div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 15, color: C.bone }}>{w.launches || 0} · {w.graduations || 0}</div></Card>
          <Card label="Tokens burned"><div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 15, color: C.bone }}>{fmtTokens(w.burned || 0)}</div></Card>
        </div>
      </Section>

      <Section title="Fees and revenue" note="1% of every trade · 40% creators · 40% protocol · 10% buybacks · 10% $KFORGE buyback and burn">
        <div style={grid(190)}>
          <Card label="Paid to the protocol"><Kas v={f.paidProtocol} usd={usd} /></Card>
          <Card label="Paid to creators"><Kas v={f.paidCreator} usd={usd} /></Card>
          <Card label="Accrued, not yet paid"><Kas v={f.pending} usd={usd} />
            <div style={{ fontSize: 12, color: C.ash, marginTop: 4 }}>{fmtKas(f.pendingProtocol || 0, 0)} protocol · {fmtKas(f.pendingCreator || 0, 0)} creators</div></Card>
          <Card label="Waiting in buyback vaults"><Kas v={f.vaultPending} usd={usd} /></Card>
        </div>
      </Section>

      <Section title="Buybacks and burns" note="each pool buys its token and burns it once its vault holds 100 KAS">
        <div style={grid(190)}>
          <Card label="Buybacks run"><div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 15, color: C.bone }}>{b.count || 0}</div></Card>
          <Card label="KAS spent on buybacks"><Kas v={b.kas} usd={usd} /></Card>
          <Card label="Burned by buybacks"><div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 15, color: C.bone }}>{fmtTokens(burned.buyback || 0)}</div></Card>
          <Card label="Burned on curve buys"><div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 15, color: C.bone }}>{fmtTokens(burned.curve || 0)}</div></Card>
        </div>
        {(b.near || []).length > 0 && (
          <div style={{ marginTop: 12, background: C.panel, border: `1px solid ${C.line}`, borderRadius: 12, padding: "6px 16px" }}>
            <div style={{ fontSize: 12, color: C.ash, padding: "8px 0 4px" }}>Next buybacks</div>
            {b.near.map((p) => (
              <div key={p.token} style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr auto", gap: 14, alignItems: "center", padding: "9px 0", borderTop: `1px solid ${C.line}` }}>
                <button onClick={() => openToken(p.token)} style={{ background: "none", border: "none", padding: 0, textAlign: "left", color: C.bone, cursor: "pointer", fontSize: 14 }}>{p.name} <span style={{ color: C.ash, fontFamily: MONO, fontSize: 12 }}>{p.ticker}</span></button>
                <Progress v={p.progress} />
                <span style={{ fontFamily: MONO, fontSize: 12.5, color: C.ash }}>{fmtKas(p.vault || 0, 1)} / 100 KAS</span>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section title="Last 30 days">
        <div style={grid(320)}>
          <Bars days={a?.daily || []} usd={usd} series={[{ key: "curveVolume", color: C.jade, label: "Curve volume" }, { key: "poolVolume", color: C.amber, label: "Pool volume" }]} />
          <Bars days={a?.daily || []} usd={usd} series={[{ key: "fees", color: C.jadeLight, label: "Fees generated" }]} />
        </div>
      </Section>

      <Section title="Tokens">
        <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
          {TABS.map(([k, l]) => <button key={k} onClick={() => setTab(k)} style={pill(tab === k)}>{l}</button>)}
        </div>
        <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 12, overflowX: "auto" }}>
          {rows.length === 0 ? (
            <div style={{ padding: 22, color: C.ashDim, fontSize: 13 }}>No tokens yet.</div>
          ) : rows.map((t, i) => (
            <div key={t.token} onClick={() => openToken(t.token)} style={{ display: "grid", gridTemplateColumns: "28px 1.6fr 1fr 1fr 1fr .8fr", gap: 12, alignItems: "center",
              padding: "11px 16px", borderTop: i ? `1px solid ${C.line}` : "none", cursor: "pointer", minWidth: 640 }}>
              <span style={{ color: C.ashDim, fontFamily: MONO, fontSize: 12 }}>{i + 1}</span>
              <span style={{ color: C.bone, fontSize: 14 }}>{t.name} <span style={{ color: C.ash, fontFamily: MONO, fontSize: 12 }}>{t.ticker}</span>
                <span style={{ marginLeft: 8, fontSize: 11, color: t.phase === "pool" ? C.amber : C.jade }}>{t.phase === "pool" ? "pool" : pct(t.progress)}</span></span>
              <span><div style={{ fontSize: 11, color: C.ashDim }}>24h volume</div><div style={{ fontFamily: MONO, fontSize: 13, color: C.bone }}>{fmtKas(t.volume24h || 0, 0)}</div></span>
              <span><div style={{ fontSize: 11, color: C.ashDim }}>Market cap</div><div style={{ fontFamily: MONO, fontSize: 13, color: C.bone }}>{fmtKas(t.marketCap || 0, 0)}</div>{fmtUsd(t.marketCap || 0, usd) && <div style={{ fontSize: 11, color: C.ash }}>{fmtUsd(t.marketCap, usd)}</div>}</span>
              <span><div style={{ fontSize: 11, color: C.ashDim }}>Fees generated</div><div style={{ fontFamily: MONO, fontSize: 13, color: C.bone }}>{fmtKas(t.fees || 0, 2)}</div></span>
              <span><div style={{ fontSize: 11, color: C.ashDim }}>Holders</div><div style={{ fontFamily: MONO, fontSize: 13, color: C.bone }}>{t.holders || 0}</div></span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Users and data">
        <div style={grid(190)}>
          <Card label="Unique holders"><div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 15, color: C.bone }}>{a?.users?.holders || 0}</div>
            <div style={{ fontSize: 12, color: C.ash, marginTop: 2 }}>{(a?.users?.avgHoldersPerToken || 0).toFixed(1)} per token</div></Card>
          <Card label="Data freshness"><div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 15, color: C.bone }}>
            {a?.indexer?.secondsSinceSave == null ? "—" : a.indexer.secondsSinceSave < 60 ? "live" : `${Math.round(a.indexer.secondsSinceSave / 60)} min behind`}</div>
            <div style={{ fontSize: 12, color: C.ash, marginTop: 2 }}>read from the Kaspa network</div></Card>
        </div>
      </Section>
    </PageShell>
  );
}


/* Hourly TVL snapshots as a line chart: [{ t (ms), tvl (sompi) }], oldest first. */
function TvlChart({ points }) {
  const [hover, setHover] = React.useState(null);
  const kas = (v) => (v / 1e8).toLocaleString(undefined, { maximumFractionDigits: 0 });
  const when = (t) => new Date(t).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const box = { background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14, padding: "16px 18px" };
  if (points.length < 2) {
    return (
      <div style={{ ...box, color: C.ash, fontSize: 13 }}>
        {points.length === 1 ? `${kas(points[0].tvl)} KAS now. ` : ""}Collecting data: a point is recorded every hour.
      </div>
    );
  }
  const W = 800, H = 180, P = 6;
  const vals = points.map((p) => p.tvl);
  const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
  const x = (i) => P + (i * (W - 2 * P)) / (points.length - 1);
  const y = (v) => H - P - ((v - lo) * (H - 2 * P)) / span;
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.tvl).toFixed(1)}`).join(" ");
  const area = `${line} L${x(points.length - 1).toFixed(1)},${H - P} L${x(0).toFixed(1)},${H - P} Z`;
  const first = vals[0], last = vals[vals.length - 1];
  const change = first ? ((last - first) / first) * 100 : 0;
  const shown = hover != null ? points[hover] : points[points.length - 1];
  return (
    <div style={box}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10, gap: 12, flexWrap: "wrap" }}>
        <div>
          <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 20, color: C.bone }}>{kas(shown.tvl)} KAS</span>
          <span style={{ fontSize: 12, color: C.ashDim, marginLeft: 10 }}>{when(shown.t)}</span>
        </div>
        <span style={{ fontFamily: MONO, fontSize: 12.5, color: change === 0 ? C.ash : change > 0 ? C.jade : C.red }}>
          {change > 0 ? "+" : ""}{change.toFixed(1)}% since {when(points[0].t)}
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ width: "100%", height: 180, display: "block", cursor: "crosshair" }}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const i = Math.round(((e.clientX - r.left) / r.width) * (points.length - 1));
          setHover(Math.max(0, Math.min(points.length - 1, i)));
        }}>
        <path d={area} fill={C.jade} opacity="0.12" />
        <path d={line} fill="none" stroke={C.jade} strokeWidth="2" vectorEffect="non-scaling-stroke" />
        {hover != null && (
          <line x1={x(hover)} x2={x(hover)} y1={P} y2={H - P} stroke={C.ash} strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        )}
      </svg>
    </div>
  );
}
