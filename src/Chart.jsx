import React, { useEffect, useRef, useState } from "react";
import { createChart, ColorType } from "lightweight-charts";
import { getCandles } from "./api";

const C = {
  base: "#0D1311", panel: "#111917", line: "#1E2A26",
  jade: "#00CF9B", jadeDeep: "#00BC8B", amber: "#FFAE4F",
  up: "#00CF9B", down: "#FF6B5C", bone: "#E8E4D8", ash: "#7C8783",
};
const TFS = ["1m", "5m", "15m", "1h", "4h", "1d"];

// deterministic-ish mock candles when no API (dev / no backend)
function mockCandles(tf) {
  const step = { "1m": 60, "5m": 300, "15m": 900, "1h": 3600, "4h": 14400, "1d": 86400 }[tf] || 3600;
  const now = Math.floor(Date.now() / 1000);
  let price = 1000;
  const out = [];
  for (let i = 120; i >= 0; i--) {
    const t = now - i * step;
    const drift = Math.sin(i / 9) * 40 + (Math.random() - 0.5) * 30;
    const o = price;
    const c = Math.max(200, o + drift);
    const h = Math.max(o, c) + Math.random() * 20;
    const l = Math.min(o, c) - Math.random() * 20;
    out.push({ t, o, h, l, c, v: Math.random() * 50000 });
    price = c;
  }
  return out;
}

export default function Chart({ tokenId }) {
  const wrap = useRef(null);
  const [tf, setTf] = useState("1h");
  const [type, setType] = useState("candles"); // candles | line

  useEffect(() => {
    if (!wrap.current) return;
    const chart = createChart(wrap.current, {
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: C.ash,
        fontFamily: "'JetBrains Mono', monospace",
      },
      grid: { vertLines: { color: C.line }, horzLines: { color: C.line } },
      rightPriceScale: { borderColor: C.line },
      timeScale: { borderColor: C.line, timeVisible: true, secondsVisible: false },
      crosshair: { mode: 0 },
      width: wrap.current.clientWidth,
      height: 380,
    });

    let cancelled = false;
    async function load() {
      let data = null;
      try { data = await getCandles(tokenId, tf); } catch (e) { /* fall to mock */ }
      if (cancelled) return;
      if (!data || !data.length) data = mockCandles(tf);

      let series;
      if (type === "candles") {
        series = chart.addCandlestickSeries({
          upColor: C.up, downColor: C.down,
          borderUpColor: C.up, borderDownColor: C.down,
          wickUpColor: C.up, wickDownColor: C.down,
        });
        series.setData(data.map((d) => ({ time: d.t, open: d.o, high: d.h, low: d.l, close: d.c })));
      } else {
        series = chart.addAreaSeries({
          lineColor: C.jade,
          topColor: "rgba(0,207,155,.25)",
          bottomColor: "rgba(0,207,155,0)",
          lineWidth: 2,
        });
        series.setData(data.map((d) => ({ time: d.t, value: d.c })));
      }

      const vol = chart.addHistogramSeries({
        priceFormat: { type: "volume" },
        priceScaleId: "",
      });
      vol.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
      vol.setData(data.map((d) => ({
        time: d.t,
        value: d.v,
        color: d.c >= d.o ? "rgba(0,207,155,.30)" : "rgba(255,107,92,.30)",
      })));

      chart.timeScale().fitContent();
    }
    load();

    const onResize = () => wrap.current && chart.applyOptions({ width: wrap.current.clientWidth });
    window.addEventListener("resize", onResize);
    return () => {
      cancelled = true;
      window.removeEventListener("resize", onResize);
      chart.remove();
    };
  }, [tokenId, tf, type]);

  return (
    <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 16, padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div style={{ display: "flex", background: C.base, borderRadius: 8, padding: 3, gap: 2 }}>
          {["candles", "line"].map((t) => (
            <button key={t} onClick={() => setType(t)} style={{
              fontSize: 12, fontWeight: 600, padding: "5px 12px", borderRadius: 6, border: "none",
              cursor: "pointer", textTransform: "capitalize",
              background: type === t ? C.line : "transparent",
              color: type === t ? C.bone : C.ash,
            }}>{t}</button>
          ))}
        </div>
        <div style={{ display: "flex", background: C.base, borderRadius: 8, padding: 3, gap: 2 }}>
          {TFS.map((x) => (
            <button key={x} onClick={() => setTf(x)} style={{
              fontSize: 12, fontWeight: 600, padding: "5px 10px", borderRadius: 6, border: "none",
              cursor: "pointer", fontFamily: "'JetBrains Mono',monospace",
              background: tf === x ? C.jade : "transparent",
              color: tf === x ? C.base : C.ash,
            }}>{x}</button>
          ))}
        </div>
      </div>
      <div ref={wrap} style={{ width: "100%", height: 380 }} />
    </div>
  );
}
