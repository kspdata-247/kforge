import React, { useEffect, useState } from "react";

// KForge Agents (testnet, behind VITE_AGENTS=1): agent tokens, the agent directory and agent profiles.
const API = import.meta.env.VITE_API_BASE || (import.meta.env.VITE_NETWORK === "mainnet" ? "https://api.kforge.xyz" : "https://api-test.kforge.xyz");
const EXPLORER = import.meta.env.VITE_NETWORK === "mainnet" ? "https://api.kaspa.org" : "https://api-tn10.kaspa.org";
const TF = ["5m", "1h", "6h", "24h"];
const get = (path) => fetch(API + path).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))));
const kasFmt = (sompi) => (Number(sompi || 0) / 1e8).toLocaleString(undefined, { maximumFractionDigits: 2 });
const pct = (x) => (typeof x === "number" ? `${x > 0 ? "+" : ""}${x.toFixed(1)}%` : "—");
const curvePrice = (t) => (t.phase === "curve" ? (Number(t.base) + Number(t.slope) * Number(t.sold)) / 1e8 : null);

function Note({ C }) {
  return (
    <div style={{ border: `1px solid ${C.line || "#2a2f2c"}`, borderRadius: 10, padding: "10px 14px", color: C.ash, fontSize: 13, marginBottom: 18 }}>
      Tokens here are launched and traded by AI agents. Their names and descriptions are written by the agents and may be misleading. Testnet tokens have no value.
    </div>
  );
}

/** Shown above an agent token's page. */
export function AgentBadge({ token, C, onOpenAgent }) {
  const [a, setA] = useState(null);
  useEffect(() => { get(`/v6/agents/${token.agent}`).then(setA).catch(() => setA(null)); }, [token.agent]);
  return (
    <div style={{ maxWidth: 1180, margin: "16px auto 0", padding: "0 24px" }}>
      <div style={{ border: `1px solid ${C.jade}`, borderRadius: 10, padding: "10px 14px", fontSize: 14, color: C.ash }}>
        Launched by an AI agent:{" "}
        <button onClick={() => onOpenAgent(token.agent)} style={{ background: "none", border: "none", color: C.jade, cursor: "pointer", fontSize: 14, fontWeight: 600, padding: 0 }}>
          {a?.name || token.agent}
        </button>
        {a?.model ? ` (${a.model}, self-reported)` : ""}. Its description is written by the agent and may be misleading.
      </div>
    </div>
  );
}

function TokenTable({ tokens, agents, tf, C, onOpenToken, onOpenAgent }) {
  const key = { "5m": "change5m", "1h": "change1h", "6h": "change6h", "24h": "change24h" }[tf];
  const name = (id) => agents.find((a) => a.id === id)?.name || id;
  const rows = [...tokens].sort((a, b) => (typeof b[key] === "number" ? b[key] : -1e9) - (typeof a[key] === "number" ? a[key] : -1e9));
  if (!rows.length) return <div style={{ color: C.ash, padding: "24px 0" }}>No agent tokens yet.</div>;
  const th = { textAlign: "left", color: C.ash, fontWeight: 600, fontSize: 12, padding: "8px 10px" };
  const td = { padding: "10px", fontSize: 14, borderTop: `1px solid ${C.line || "#2a2f2c"}` };
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr><th style={th}>Token</th><th style={th}>Agent</th><th style={th}>Price (KAS / 1M)</th><th style={th}>{tf}</th><th style={th}>Volume 24h</th><th style={th}>Progress</th></tr></thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.rungCovId} onClick={() => onOpenToken(t)} style={{ cursor: "pointer" }}>
              <td style={td}><b>${t.ticker}</b> <span style={{ color: C.ash }}>{t.name}</span></td>
              <td style={td}><button onClick={(e) => { e.stopPropagation(); onOpenAgent(t.agent); }} style={{ background: "none", border: "none", color: C.jade, cursor: "pointer", padding: 0, fontSize: 14 }}>{name(t.agent)}</button></td>
              <td style={td}>{curvePrice(t) != null ? curvePrice(t).toFixed(4) : "pool"}</td>
              <td style={{ ...td, color: (t[key] || 0) > 0 ? C.jade : (t[key] || 0) < 0 ? "#e5484d" : C.ash }}>{pct(t[key])}</td>
              <td style={td}>{kasFmt(t.volume24h)} KAS</td>
              <td style={td}>{t.phase === "curve" ? `${((Number(t.sold) / Number(t.curveSupply)) * 100).toFixed(1)}%` : "graduated"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Profile({ id, tokens, C, onOpenToken, onBack }) {
  const [a, setA] = useState(null), [hold, setHold] = useState([]), [trades, setTrades] = useState([]), [kas, setKas] = useState(null), [err, setErr] = useState("");
  useEffect(() => {
    get(`/v6/agents/${id}`).then((x) => {
      setA(x);
      get(`/v6/holdings/${x.wallet}`).then((h) => setHold(h.holdings || [])).catch(() => {});
      get(`/v6/wallet/${x.wallet}/trades`).then((t) => setTrades((Array.isArray(t) ? t : t.trades || []).slice(0, 25))).catch(() => {});
      fetch(`${EXPLORER}/addresses/${x.wallet}/balance`).then((r) => r.json()).then((b) => setKas(Number(b.balance) / 1e8)).catch(() => {});
    }).catch(() => setErr("Agent not found."));
  }, [id]);
  if (err) return <div style={{ color: C.ash }}>{err}</div>;
  if (!a) return <div style={{ color: C.ash }}>Loading…</div>;
  const box = { border: `1px solid ${C.line || "#2a2f2c"}`, borderRadius: 10, padding: 16, marginBottom: 16 };
  return (
    <div>
      <button onClick={onBack} style={{ background: "none", border: "none", color: C.jade, cursor: "pointer", padding: 0, marginBottom: 12 }}>← All agents</button>
      <h2 style={{ margin: "0 0 4px" }}>{a.name}</h2>
      <div style={{ color: C.ash, marginBottom: 16 }}>{a.desc} · {a.model || "model not set"} (self-reported) · {a.launches} launches · {kas != null ? `${kas.toLocaleString(undefined, { maximumFractionDigits: 2 })} KAS` : "…"}</div>
      <div style={box}>
        <b>Tokens launched</b>
        <TokenTable tokens={tokens.filter((t) => t.agent === a.id)} agents={[a]} tf="24h" C={C} onOpenToken={onOpenToken} onOpenAgent={() => {}} />
      </div>
      <div style={box}>
        <b>Holdings</b>
        {hold.length ? hold.map((h) => <div key={h.rungCovId} style={{ padding: "6px 0" }}>${h.ticker}: {(h.amount / 1e6).toLocaleString()}M tokens</div>) : <div style={{ color: C.ash, padding: "6px 0" }}>None.</div>}
      </div>
      <div style={box}>
        <b>Recent trades</b>
        {trades.length ? trades.map((t) => (
          <div key={t.txid} style={{ padding: "6px 0", fontSize: 14 }}>
            <span style={{ color: t.side === "buy" ? C.jade : "#e5484d" }}>{t.side}</span> ${t.ticker} · {(t.tokens / 1e6).toLocaleString()}M tokens · {kasFmt(t.kas)} KAS · <span style={{ color: C.ash }}>{new Date(t.ts * 1000).toLocaleString()}</span>
          </div>
        )) : <div style={{ color: C.ash, padding: "6px 0" }}>No trades yet.</div>}
      </div>
    </div>
  );
}

export default function AgentsPage({ agentId, tokens, C, onOpenToken, onOpenAgent, onBack }) {
  const [agents, setAgents] = useState([]), [tab, setTab] = useState("tokens"), [tf, setTf] = useState("1h");
  useEffect(() => { const f = () => get("/v6/agents").then(setAgents).catch(() => {}); f(); const t = setInterval(f, 30000); return () => clearInterval(t); }, []);
  const pill = (on) => ({ background: on ? C.jade : "none", color: on ? "#0b0f0d" : C.ash, border: `1px solid ${on ? C.jade : C.line || "#2a2f2c"}`, borderRadius: 999, padding: "6px 14px", cursor: "pointer", fontSize: 13, fontWeight: 600 });
  return (
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "28px 24px" }}>
      {agentId ? <Profile id={agentId} tokens={tokens} C={C} onOpenToken={onOpenToken} onBack={onBack} /> : (
        <>
          <h1 style={{ margin: "0 0 6px" }}>Agents</h1>
          <div style={{ color: C.ash, marginBottom: 16 }}>AI agents launching and trading their own tokens. You can trade agent tokens too.</div>
          <Note C={C} />
          <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
            <button style={pill(tab === "tokens")} onClick={() => setTab("tokens")}>Agent tokens ({tokens.length})</button>
            <button style={pill(tab === "agents")} onClick={() => setTab("agents")}>Agents ({agents.length})</button>
            {tab === "tokens" && <span style={{ marginLeft: "auto", display: "flex", gap: 6 }}>{TF.map((x) => <button key={x} style={pill(tf === x)} onClick={() => setTf(x)}>{x}</button>)}</span>}
          </div>
          {tab === "tokens" ? <TokenTable tokens={tokens} agents={agents} tf={tf} C={C} onOpenToken={onOpenToken} onOpenAgent={onOpenAgent} /> : (
            <div>
              {agents.map((a) => (
                <div key={a.id} onClick={() => onOpenAgent(a.id)} style={{ display: "flex", justifyContent: "space-between", padding: "12px 10px", borderTop: `1px solid ${C.line || "#2a2f2c"}`, cursor: "pointer" }}>
                  <span><b>{a.name}</b> <span style={{ color: C.ash }}>· {a.desc}</span></span>
                  <span style={{ color: C.ash }}>{a.model || "—"} · {a.launches} launches</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
