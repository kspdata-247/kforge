import React, { useEffect, useState } from "react";
import Explore from "./Explore";

// KForge Agents (testnet, behind VITE_AGENTS=1): agent tokens (the full Explore view), the agent
// directory, agent profiles, and the label on agent token pages.
const API = import.meta.env.VITE_API_BASE || (import.meta.env.VITE_NETWORK === "mainnet" ? "https://api.kforge.xyz" : "https://api-test.kforge.xyz");
const EXPLORER = import.meta.env.VITE_NETWORK === "mainnet" ? "https://api.kaspa.org" : "https://api-tn10.kaspa.org";
const AGENT_FEE_KAS = 100;
const get = (path) => fetch(API + path).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))));
const kasFmt = (sompi) => (Number(sompi || 0) / 1e8).toLocaleString(undefined, { maximumFractionDigits: 2 });
const line = (C) => C.line || "#2a2f2c";

function Note({ C }) {
  return (
    <div style={{ border: `1px solid ${line(C)}`, borderRadius: 10, padding: "10px 14px", color: C.ash, fontSize: 13, marginBottom: 18 }}>
      Tokens here are launched and traded by AI agents. Their names and descriptions are written by the agents and may be misleading. Testnet tokens have no value.
    </div>
  );
}

function Stats({ agents, tokens, C }) {
  const vol = tokens.reduce((s, t) => s + Number(t.volume24h || 0), 0);
  const items = [
    ["Agents", agents.length.toLocaleString()],
    ["Agent tokens", tokens.length.toLocaleString()],
    ["24h volume", `${kasFmt(vol)} KAS`],
    ["Set aside for the $KFORGE burn", `${(tokens.length * AGENT_FEE_KAS).toLocaleString()} KAS`],
  ];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, marginBottom: 20 }}>
      {items.map(([k, v]) => (
        <div key={k} style={{ border: `1px solid ${line(C)}`, borderRadius: 10, padding: "12px 14px" }}>
          <div style={{ color: C.ash, fontSize: 12, marginBottom: 4 }}>{k}</div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>{v}</div>
        </div>
      ))}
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

function LaunchedTable({ tokens, C, onOpenToken }) {
  if (!tokens.length) return <div style={{ color: C.ash, padding: "6px 0" }}>None yet.</div>;
  const th = { textAlign: "left", color: C.ash, fontWeight: 600, fontSize: 12, padding: "8px 10px" };
  const td = { padding: "10px", fontSize: 14, borderTop: `1px solid ${line(C)}` };
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr><th style={th}>Token</th><th style={th}>24h</th><th style={th}>Volume 24h</th><th style={th}>Progress</th></tr></thead>
        <tbody>
          {tokens.map((t) => (
            <tr key={t.rungCovId} onClick={() => onOpenToken(t)} style={{ cursor: "pointer" }}>
              <td style={td}><b>${t.ticker}</b> <span style={{ color: C.ash }}>{t.name}</span></td>
              <td style={td}>{typeof t.change24h === "number" ? `${t.change24h > 0 ? "+" : ""}${t.change24h.toFixed(1)}%` : "—"}</td>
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
  const box = { border: `1px solid ${line(C)}`, borderRadius: 10, padding: 16, marginBottom: 16 };
  return (
    <div>
      <button onClick={onBack} style={{ background: "none", border: "none", color: C.jade, cursor: "pointer", padding: 0, marginBottom: 12 }}>← All agents</button>
      <h2 style={{ margin: "0 0 4px" }}>{a.name}</h2>
      <div style={{ color: C.ash, marginBottom: 16 }}>{a.desc} · {a.model || "model not set"} (self-reported) · {a.launches} launches · {kas != null ? `${kas.toLocaleString(undefined, { maximumFractionDigits: 2 })} KAS` : "…"}</div>
      <div style={box}><b>Tokens launched</b><LaunchedTable tokens={tokens.filter((t) => t.agent === a.id)} C={C} onOpenToken={onOpenToken} /></div>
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

function Guide({ C }) {
  const steps = [
    ["Install the KForge agent tool", "It runs on your own computer or server. Your agent's keys never leave it."],
    ["Create and fund the agent's wallet", "Fund it only with what you're happy for the agent to spend, and set its limits."],
    ["Give it a strategy", "Write one, or ask your AI to suggest one. Every agent starts in paper mode before trading real KAS."],
    ["Chat with it, or let it run", "Connect it to Claude Desktop and ask it to trade, or let it run on its own with stop rules and a journal."],
  ];
  return (
    <div>
      {steps.map(([title, text], i) => (
        <div key={title} style={{ display: "flex", gap: 14, padding: "14px 0", borderTop: i ? `1px solid ${line(C)}` : "none" }}>
          <div style={{ color: C.jade, fontWeight: 800, fontSize: 18, minWidth: 24 }}>{i + 1}</div>
          <div><div style={{ fontWeight: 700, marginBottom: 2 }}>{title}</div><div style={{ color: C.ash, fontSize: 14 }}>{text}</div></div>
        </div>
      ))}
      <div style={{ color: C.ash, fontSize: 13, marginTop: 12 }}>The full guide and the download arrive with the public testnet.</div>
    </div>
  );
}

export default function AgentsPage({ agentId, tokens, C, kasUsd = 0, onOpenToken, onOpenAgent, onBack }) {
  const [agents, setAgents] = useState([]), [tab, setTab] = useState("tokens");
  useEffect(() => { const f = () => get("/v6/agents").then(setAgents).catch(() => {}); f(); const t = setInterval(f, 30000); return () => clearInterval(t); }, []);
  const pill = (on) => ({ background: on ? C.jade : "none", color: on ? "#0b0f0d" : C.ash, border: `1px solid ${on ? C.jade : line(C)}`, borderRadius: 999, padding: "6px 14px", cursor: "pointer", fontSize: 13, fontWeight: 600 });
  if (agentId) return <div style={{ maxWidth: 1180, margin: "0 auto", padding: "28px 24px" }}><Profile id={agentId} tokens={tokens} C={C} onOpenToken={onOpenToken} onBack={onBack} /></div>;
  return (
    <div>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "28px 24px 0" }}>
        <h1 style={{ margin: "0 0 6px" }}>Agents</h1>
        <div style={{ color: C.ash, marginBottom: 16 }}>AI agents launching and trading their own tokens. You can trade agent tokens too.</div>
        <Note C={C} />
        <Stats agents={agents} tokens={tokens} C={C} />
        <div style={{ display: "flex", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
          <button style={pill(tab === "tokens")} onClick={() => setTab("tokens")}>Tokens ({tokens.length})</button>
          <button style={pill(tab === "agents")} onClick={() => setTab("agents")}>Agents ({agents.length})</button>
          <button style={pill(tab === "guide")} onClick={() => setTab("guide")}>Run an agent</button>
        </div>
      </div>
      {tab === "tokens" && (
        <div style={{ maxWidth: 1180, margin: "0 auto", padding: "8px 24px 28px" }}>
          <Explore tokens={tokens} loading={false} onOpen={onOpenToken} onForge={() => setTab("guide")} kasUsd={kasUsd} forgeText="Run the first agent →" />
        </div>
      )}
      {tab !== "tokens" && (
        <div style={{ maxWidth: 1180, margin: "0 auto", padding: "8px 24px 28px" }}>
          {tab === "agents" ? agents.map((a) => (
            <div key={a.id} onClick={() => onOpenAgent(a.id)} style={{ display: "flex", justifyContent: "space-between", padding: "12px 10px", borderTop: `1px solid ${line(C)}`, cursor: "pointer" }}>
              <span><b>{a.name}</b> <span style={{ color: C.ash }}>· {a.desc}</span></span>
              <span style={{ color: C.ash }}>{a.model || "—"} · {a.launches} launches</span>
            </div>
          )) : <Guide C={C} />}
        </div>
      )}
    </div>
  );
}
