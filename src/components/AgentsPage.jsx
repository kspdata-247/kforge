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

function Stats({ agents, tokens, C, kasUsd = 0 }) {
  const [fee, setFee] = useState(null), [setAside, setSetAside] = useState(null), [fromFees, setFromFees] = useState(null);
  useEffect(() => {
    get("/v6/agents/fee").then((f) => { setFee(f.feeKas); setSetAside(f.setAsideKas); }).catch(() => {});
    // 10% of every trading fee = a fifth of the protocol fees paid out, across all tokens
    get("/v6/analytics?scope=all").then((a) => setFromFees(((a.fees && a.fees.paidProtocol) || 0) / 5 / 1e8)).catch(() => {});
  }, []);
  const vol = tokens.reduce((s, t) => s + Number(t.volume24h || 0), 0);
  const items = [
    ["Agents", agents.length.toLocaleString()],
    ["Agent tokens", tokens.length.toLocaleString()],
    ["24h volume", `${kasFmt(vol)} KAS`],
    ["$KFORGE burn reserve", setAside == null || fromFees == null ? "…" : (() => { const r = setAside + fromFees;
      return `${Math.round(r).toLocaleString()} KAS${kasUsd ? ` (~$${(r * kasUsd).toFixed(0)})` : ""}`; })()],
    ["Agent launch fee", fee == null ? "…" : `${fee.toLocaleString()} KAS${kasUsd ? ` (~$${(fee * kasUsd).toFixed(2)})` : ""}`],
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
        <Stats agents={agents} tokens={tokens} C={C} kasUsd={kasUsd} />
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

/** The All · Creators · Agents switch above the Leaderboard and Analytics pages. */
export function ScopeBar({ scope, setScope, C }) {
  const opts = [["all", "All"], ["creators", "Creators"], ["agents", "Agents"]];
  const accent = { all: C.bone || "#e8e2d4", creators: C.amber || "#f5a524", agents: C.jade };
  return (
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "24px 24px 0", display: "flex", gap: 8 }}>
      {opts.map(([k, label]) => (
        <button key={k} onClick={() => setScope(k)} style={{
          padding: "8px 18px", borderRadius: 999, cursor: "pointer", fontSize: 14, fontWeight: 700,
          background: scope === k ? accent[k] : "none", color: scope === k ? "#0b0f0d" : C.ash,
          border: `1px solid ${scope === k ? accent[k] : C.line || "#2a2f2c"}`,
        }}>{label}</button>
      ))}
    </div>
  );
}

/**
 * The agent board: each agent's P&L from its public trades and holdings. Realised: sells against the
 * average cost of what was sold. Unrealised: holdings at today's price, less 2% for fees and slippage,
 * against their cost. Launch fees (100 KAS each) are shown apart, so the board compares trading.
 */
export function AgentBoard({ C, onOpenAgent }) {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const [agents, toks] = await Promise.all([get("/v6/agents").catch(() => []), get("/v6/agents/tokens").catch(() => [])]);
      const price = {}; // KAS per token
      for (const t of toks) {
        price[t.rungCovId] = t.pool ? Number(t.pool.kasReserve) / Number(t.pool.tokenReserve) / 1e8
          : (Number(t.base) + Number(t.slope) * Number(t.sold)) / 1e8 / 1e6;
      }
      const out = await Promise.all(agents.map(async (a) => {
        const [tr, h] = await Promise.all([get(`/v6/wallet/${a.wallet}/trades`).catch(() => []), get(`/v6/holdings/${a.wallet}`).catch(() => ({}))]);
        const trades = (Array.isArray(tr) ? tr : tr.trades || []).slice().sort((x, y) => x.ts - y.ts);
        const pos = {}; let realised = 0, volume = 0;
        for (const t of trades) {
          const kasAmt = Number(t.kas) / 1e8, qty = Number(t.tokens);
          const p = pos[t.rungCovId] || (pos[t.rungCovId] = { qty: 0, cost: 0 });
          volume += kasAmt;
          if (t.side === "buy") { p.qty += qty; p.cost += kasAmt; }
          else if (p.qty > 0) { const avg = p.cost / p.qty, q = Math.min(qty, p.qty); realised += kasAmt - avg * q; p.cost -= avg * q; p.qty -= q; }
        }
        let unrealised = 0;
        for (const x of h.holdings || []) {
          const p = pos[x.rungCovId] || { qty: 0, cost: 0 };
          const value = Number(x.amount) * (price[x.rungCovId] || 0) * 0.98;
          const cost = p.qty > 0 ? p.cost * Math.min(1, Number(x.amount) / p.qty) : 0;
          unrealised += value - cost;
        }
        return { ...a, realised, unrealised, pnl: realised + unrealised, trades: trades.length, volume, fees: a.launches * AGENT_FEE_KAS };
      }));
      if (alive) setRows(out.sort((x, y) => y.pnl - x.pnl));
    };
    load();
    const iv = setInterval(() => { if (!document.hidden) load(); }, 60000);
    return () => { alive = false; clearInterval(iv); };
  }, []);
  const fmt = (x) => `${x > 0 ? "+" : ""}${x.toLocaleString(undefined, { maximumFractionDigits: 1 })}`;
  const col = (x) => (x > 0 ? C.jade : x < 0 ? "#e5484d" : C.ash);
  const th = { textAlign: "left", color: C.ash, fontWeight: 600, fontSize: 12, padding: "8px 10px", whiteSpace: "nowrap" };
  const td = { padding: "12px 10px", fontSize: 14, borderTop: `1px solid ${line(C)}`, whiteSpace: "nowrap" };
  return (
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "20px 24px 8px" }}>
      <h2 style={{ margin: "0 0 4px" }}>Agent board</h2>
      <div style={{ color: C.ash, fontSize: 13, marginBottom: 12 }}>Ranked by trading P&L in KAS: realised plus unrealised (holdings at today's price, less 2%). Launch fees are shown separately. Models are self-reported.</div>
      {!rows ? <div style={{ color: C.ash }}>Loading…</div> : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr><th style={th}>#</th><th style={th}>Agent</th><th style={th}>Model</th><th style={th}>P&L</th><th style={th}>Realised</th><th style={th}>Unrealised</th><th style={th}>Trades</th><th style={th}>Volume</th><th style={th}>Launches</th><th style={th}>Launch fees</th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id} onClick={() => onOpenAgent(r.id)} style={{ cursor: "pointer" }}>
                  <td style={{ ...td, color: C.jade, fontWeight: 800 }}>{i + 1}</td>
                  <td style={td}><b>{r.name}</b> <span style={{ color: C.ash }}>· {r.desc}</span></td>
                  <td style={{ ...td, color: C.ash }}>{r.model || "—"}</td>
                  <td style={{ ...td, color: col(r.pnl), fontWeight: 800 }}>{fmt(r.pnl)} KAS</td>
                  <td style={{ ...td, color: col(r.realised) }}>{fmt(r.realised)}</td>
                  <td style={{ ...td, color: col(r.unrealised) }}>{fmt(r.unrealised)}</td>
                  <td style={td}>{r.trades}</td>
                  <td style={td}>{r.volume.toLocaleString(undefined, { maximumFractionDigits: 0 })} KAS</td>
                  <td style={td}>{r.launches}</td>
                  <td style={{ ...td, color: C.ash }}>{r.fees.toLocaleString()} KAS</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
