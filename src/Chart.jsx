import React, { useEffect, useRef, useState } from "react";
import { createChart, ColorType } from "lightweight-charts";
import { getCandles } from "./api";
import { fmtTokens, toTokens, fmtPricePerToken } from "./ui";

const C = {
  base: "#0D1311", panel: "#111917", line: "#1E2A26",
  jade: "#00CF9B", jadeDeep: "#00BC8B", jadeLight: "#00D4A0",
  amber: "#FFAE4F", amberDeep: "#FFA345",
  up: "#00CF9B", down: "#FF6B5C", bone: "#E8E4D8", ash: "#7C8783", ashDim: "#4A544F",
};
const TFS = ["1m", "5m", "15m", "1h", "4h", "1d"];

/* ---- BONDING CURVE view (on-curve tokens) ----
   Plots price = base + slope*sold across the whole curve supply, marks current
   position + graduation point. Deterministic and honest — this is what the curve IS. */
function BondingCurve({ t }) {
  const base = t.base || 1000, slope = t.slope || 1;
  const supply = t.curveSupply || 800, sold = t.sold || 0;
  const W = 720, H = 380, padL = 8, padR = 8, padT = 24, padB = 28;
  const priceAt = (s) => base + slope * s;
  const pMin = priceAt(0), pMax = priceAt(supply);
  const x = (s) => padL + (s / supply) * (W - padL - padR);
  const y = (p) => padT + (1 - (p - pMin) / (pMax - pMin || 1)) * (H - padT - padB);

  // full curve path
  const N = 80;
  let d = "";
  for (let i = 0; i <= N; i++) {
    const s = (i / N) * supply;
    d += (i === 0 ? "M" : "L") + x(s).toFixed(1) + " " + y(priceAt(s)).toFixed(1) + " ";
  }
  // filled (climbed) portion up to current sold
  let dFill = "";
  const Nf = Math.max(1, Math.round((sold / supply) * N));
  for (let i = 0; i <= Nf; i++) {
    const s = (i / Nf) * sold;
    dFill += (i === 0 ? "M" : "L") + x(s).toFixed(1) + " " + y(priceAt(s)).toFixed(1) + " ";
  }
  const cx = x(sold), cy = y(priceAt(sold));
  const pct = Math.round((sold / supply) * 100);

  return (
    <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16, padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: C.bone }}>Bonding curve</span>
        <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 12.5, color: C.jade }}>
          {fmtTokens(toTokens(sold))} / {fmtTokens(toTokens(supply))} sold · {pct}%
        </span>
      </div>
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: "block" }}>
        <defs>
          <linearGradient id="curveFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="rgba(0,207,155,.22)" />
            <stop offset="1" stopColor="rgba(0,207,155,0)" />
          </linearGradient>
        </defs>
        {/* grid */}
        {[0.25, 0.5, 0.75].map((f, i) => (
          <line key={i} x1={padL} x2={W - padR} y1={padT + f * (H - padT - padB)} y2={padT + f * (H - padT - padB)}
            stroke={C.line} strokeWidth="1" />
        ))}
        {/* full curve (dim) */}
        <path d={d} fill="none" stroke={C.ashDim} strokeWidth="2" strokeDasharray="3 4" opacity="0.6" />
        {/* area under climbed portion */}
        <path d={`${dFill} L ${cx} ${H - padB} L ${padL} ${H - padB} Z`} fill="url(#curveFill)" />
        {/* climbed curve (bright) */}
        <path d={dFill} fill="none" stroke={C.jade} strokeWidth="2.5" />
        {/* graduation marker at the end */}
        <g>
          <line x1={x(supply)} x2={x(supply)} y1={padT} y2={H - padB} stroke={C.amber} strokeWidth="1" strokeDasharray="2 3" opacity="0.5" />
          <circle cx={x(supply)} cy={y(pMax)} r="5" fill={C.amber} />
          <text x={x(supply) - 6} y={y(pMax) - 10} textAnchor="end" fill={C.amber}
            style={{ font: "600 11px 'JetBrains Mono',monospace" }}>graduation</text>
        </g>
        {/* current position */}
        <circle cx={cx} cy={cy} r="6" fill={C.jadeLight} stroke={C.base} strokeWidth="2" />
        <text x={cx} y={cy - 14} textAnchor="middle" fill={C.bone}
          style={{ font: "600 11px 'JetBrains Mono',monospace" }}>{fmtPricePerToken(priceAt(sold) / 1e6)} KAS</text>
      </svg>
      <div style={{ fontSize: 12, color: C.ash, marginTop: 8, lineHeight: 1.5 }}>
        Price rises deterministically as tokens sell, set by the covenant rather than a pool. At{" "}
        {fmtTokens(toTokens(supply))} sold the curve graduates into an ownerless AMM, and trading (with
        a candlestick chart) begins.
      </div>
    </div>
  );
}

/* ---- CANDLESTICK view (graduated/pool tokens) ---- */
function mockCandles(tf) {
  const step = { "1m": 60, "5m": 300, "15m": 900, "1h": 3600, "4h": 14400, "1d": 86400 }[tf] || 3600;
  const now = Math.floor(Date.now() / 1000);
  let price = 1000; const out = [];
  for (let i = 120; i >= 0; i--) {
    const t = now - i * step;
    const drift = Math.sin(i / 9) * 40 + (Math.random() - 0.5) * 30;
    const o = price; const c = Math.max(200, o + drift);
    const h = Math.max(o, c) + Math.random() * 20; const l = Math.min(o, c) - Math.random() * 20;
    out.push({ t, o, h, l, c, v: Math.random() * 50000 }); price = c;
  }
  return out;
}

function CandleChart({ tokenId, initialTf = "1h" }) {
  const wrap = useRef(null);
  const [tf, setTf] = useState(initialTf);
  const [type, setType] = useState("candles");

  useEffect(() => {
    if (!wrap.current) return;
    const chart = createChart(wrap.current, {
      layout: { background: { type: ColorType.Solid, color: "transparent" }, textColor: C.ash, fontFamily: "'JetBrains Mono', monospace" },
      grid: { vertLines: { color: C.line }, horzLines: { color: C.line } },
      rightPriceScale: {
        borderColor: C.line,
        // Graduation moves the price ~19x in one candle. On a linear scale that bar
        // sets the whole range and every later trade, which moves 1-3%, collapses into
        // a flat line with no visible body. Log keeps both legible.
        mode: 1,
      },
      timeScale: { borderColor: C.line, timeVisible: true, secondsVisible: false },
      localization: {
        // prices are tiny (KAS per single token), so show enough significant digits
        // a price is never negative; without this the axis auto-scaled to -3.388e-21
        priceFormatter: (v) => (v <= 0 ? "0" : v >= 0.001 ? v.toFixed(6) : v.toExponential(3)),
      },
      crosshair: { mode: 0 },
      width: wrap.current.clientWidth, height: 380,
    });
    let cancelled = false;
    // Series handles live out here so the poll can push new data into the EXISTING
    // chart. Rebuilding it every tick would flicker and throw away the user's zoom.
    let priceSeries = null, volSeries = null;
    const shape = (raw) => {
      const P = 1e6 * 1e8;
      return (raw || []).map((d) => ({
        t: d.t, o: d.o / P, h: d.h / P, l: d.l / P, c: d.c / P, v: (d.v || 0) / 1e8,
      }));
    };
    const push = (data) => {
      if (!priceSeries) return;
      if (type === "candles") {
        priceSeries.setData(data.map((d) => ({ time: d.t, open: d.o, high: d.h, low: d.l, close: d.c })));
      } else {
        priceSeries.setData(data.map((d) => ({ time: d.t, value: d.c })));
      }
      volSeries && volSeries.setData(data.map((d) => ({ time: d.t, value: d.v,
        color: d.c >= d.o ? "rgba(0,207,155,.30)" : "rgba(255,107,92,.30)" })));
    };
    (async () => {
      let data = null;
      try { data = await getCandles(tokenId, tf); } catch (e) {}
      if (cancelled) return;
      if (!data || !data.length) data = [];  // no trades yet -> empty chart, not fake data
      // The API returns price in SOMPI PER LOT (1 lot = 1,000,000 tokens) and volume
      // in sompi. The UI speaks KAS per single token, so convert here, once.
      const P = 1e6 * 1e8;   // lot -> token, sompi -> KAS
      data = data.map((d) => ({
        t: d.t,
        o: d.o / P, h: d.h / P, l: d.l / P, c: d.c / P,
        v: (d.v || 0) / 1e8,
      }));
      let series;
      if (type === "candles") {
        series = chart.addCandlestickSeries({ upColor: C.up, downColor: C.down, borderUpColor: C.up, borderDownColor: C.down, wickUpColor: C.up, wickDownColor: C.down });
        series.applyOptions({ priceFormat: { type: "price", precision: 8, minMove: 0.00000001 } });
        series.setData(data.map((d) => ({ time: d.t, open: d.o, high: d.h, low: d.l, close: d.c })));
      } else {
        series = chart.addAreaSeries({ lineColor: C.jade, topColor: "rgba(0,207,155,.25)", bottomColor: "rgba(0,207,155,0)", lineWidth: 2 });
        series.applyOptions({ priceFormat: { type: "price", precision: 8, minMove: 0.00000001 } });
        series.setData(data.map((d) => ({ time: d.t, value: d.c })));
      }
      // keep the price scale at or above zero
      series.priceScale().applyOptions({
        autoScaleInfoProvider: (orig) => {
          const r = orig();
          if (r && r.priceRange && r.priceRange.minValue < 0) r.priceRange.minValue = 0;
          return r;
        },
      });
      const vol = chart.addHistogramSeries({ priceFormat: { type: "volume" }, priceScaleId: "" });
      vol.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
      vol.setData(data.map((d) => ({ time: d.t, value: d.v, color: d.c >= d.o ? "rgba(0,207,155,.30)" : "rgba(255,107,92,.30)" })));
      chart.timeScale().fitContent();
      priceSeries = series; volSeries = vol;
    })();
    // The chart only ever loaded once, so a trade did not appear until the component
    // remounted. Poll on the backend's own tick cadence.
    const refresh = async () => {
      try { const raw = await getCandles(tokenId, tf); if (!cancelled) push(shape(raw)); } catch (e) {}
    };
    // only while visible, and once on return
    const tick = () => { if (!document.hidden) refresh(); };
    document.addEventListener("visibilitychange", tick);
    const poll = setInterval(tick, 20000);
    const onResize = () => wrap.current && chart.applyOptions({ width: wrap.current.clientWidth });
    window.addEventListener("resize", onResize);
    return () => { cancelled = true; clearInterval(poll); document.removeEventListener("visibilitychange", tick); window.removeEventListener("resize", onResize); chart.remove(); };
  }, [tokenId, tf, type]);

  return (
    <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16, padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div style={{ display: "flex", background: C.base, borderRadius: 8, padding: 3, gap: 2 }}>
          {["candles", "line"].map((x) => (
            <button key={x} onClick={() => setType(x)} style={{ fontSize: 12, fontWeight: 600, padding: "5px 12px", borderRadius: 6, border: "none", cursor: "pointer", textTransform: "capitalize", background: type === x ? C.line : "transparent", color: type === x ? C.bone : C.ash }}>{x}</button>
          ))}
        </div>
        <div style={{ display: "flex", background: C.base, borderRadius: 8, padding: 3, gap: 2 }}>
          {TFS.map((x) => (
            <button key={x} onClick={() => setTf(x)} style={{ fontSize: 12, fontWeight: 600, padding: "5px 10px", borderRadius: 6, border: "none", cursor: "pointer", fontFamily: "'JetBrains Mono',monospace", background: tf === x ? C.jade : "transparent", color: tf === x ? C.base : C.ash }}>{x}</button>
          ))}
        </div>
      </div>
      <div ref={wrap} style={{ width: "100%", height: 380 }} />
    </div>
  );
}

/* route by phase: curve tokens get the bonding curve, pool tokens get candlesticks */
export default function Chart({ tokenId, token }) {
  const graduated = token && token.phase === "Graduated";
  // a fresh pool has minutes of history, so 5m shows something; 1h shows one bar
  if (graduated) return <CandleChart tokenId={tokenId} initialTf="5m" />;
  if (token) return <BondingCurve t={token} />;
  return <CandleChart tokenId={tokenId} />;
}
