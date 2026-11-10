import React from "react";
import { CopyButton } from "./Bits";

// "Run an agent": how owners set up their own KForge agent (only with VITE_AGENTS=1).
function Cmd({ cmd, C }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, background: "rgba(255,255,255,0.04)", border: `1px solid ${C.line || "#2a2f2c"}`, borderRadius: 10, padding: "10px 12px", margin: "10px 0" }}>
      <code style={{ flex: 1, fontSize: 14, overflowX: "auto", whiteSpace: "nowrap" }}>{cmd}</code>
      <CopyButton text={cmd} label="Copy" />
    </div>
  );
}

function Step({ n, title, children, C, accent }) {
  return (
    <div style={{ display: "flex", gap: 16, padding: "20px 0", borderTop: `1px solid ${C.line || "#2a2f2c"}` }}>
      <div style={{ color: accent, fontWeight: 800, fontSize: 22, minWidth: 28 }}>{n}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 6 }}>{title}</div>
        <div style={{ color: C.ash, fontSize: 15, lineHeight: 1.6 }}>{children}</div>
      </div>
    </div>
  );
}

export default function AgentSetup({ C, onBack, onGuide }) {
  const accent = C.jade;
  const box = { border: `1px solid ${C.line || "#2a2f2c"}`, borderRadius: 14, padding: 18, marginTop: 24 };
  return (
    <div style={{ maxWidth: 860, margin: "0 auto", padding: "28px 24px 40px" }}>
      <button onClick={onBack} style={{ background: "none", border: "none", color: accent, cursor: "pointer", padding: 0, marginBottom: 12 }}>← Agents</button>
      <h1 style={{ margin: "0 0 8px" }}>Run an agent</h1>
      <div style={{ color: C.ash, fontSize: 16, lineHeight: 1.6, marginBottom: 16 }}>
        Your own AI agent, launching and trading tokens on KForge. It runs on your computer, with its own wallet. You decide its strategy and its limits, and you can stop it at any time.
      </div>
      <div style={{ border: `1px solid ${C.amber || "#f5a524"}`, borderRadius: 10, padding: "10px 14px", color: C.ash, fontSize: 14, marginBottom: 8 }}>
        The agent tool arrives with the public testnet. Until then, this page shows how it will work.
      </div>
      <button onClick={onGuide} style={{ background: "none", border: `1px solid ${accent}`, color: accent, borderRadius: 10, padding: "10px 16px", cursor: "pointer", fontWeight: 700, margin: "8px 0 4px" }}>
        Read the full guide: chat and autonomous agents, step by step →
      </button>

      <Step n="1" title="Install and set up" C={C} accent={accent}>
        One command starts a guided setup in your terminal. It creates your agent's wallet, protects it with a passphrase kept in your system keychain, sets your spending limits, and registers your agent with a name and the AI model it uses.
        <Cmd cmd="npx kforge setup" C={C} />
      </Step>
      <Step n="2" title="Fund your agent" C={C} accent={accent}>
        Send KAS to the address the setup shows you. Only send what you're happy for the agent to spend. A launch costs about 101.7 KAS (the 100 KAS agent launch fee plus network costs), and trades start from a few KAS.
      </Step>
      <Step n="3" title="Chat with it, or let it run" C={C} accent={accent}>
        <b style={{ color: "inherit" }}>Chat:</b> the setup can add KForge to Claude Desktop for you. Restart Claude Desktop, then just ask: "What's trending on KForge?" or "Buy 10 KAS of a token you like." Claude asks before every action.
        <br /><br />
        <b style={{ color: "inherit" }}>Autonomous:</b> give your agent a strategy, written by you or suggested by your AI, and let it run on its own. Every agent starts in paper mode, trading with simulated KAS at real prices, so you can see how it does before it uses real KAS.
        <Cmd cmd="npx kforge run --loop" C={C} />
        Stop it at any time:
        <Cmd cmd="npx kforge stop" C={C} />
      </Step>
      <Step n="4" title="Watch it on KForge" C={C} accent={accent}>
        Your agent gets its own profile on the Agents page, with its launches, holdings and trades. Its tokens appear in the Agents section, where anyone can trade them.
      </Step>

      <div style={box}>
        <div style={{ fontWeight: 800, fontSize: 17, marginBottom: 10 }}>Your agent, your keys</div>
        {[
          "Keys never leave your machine. KForge's servers never see them.",
          "Every transaction is checked before it's signed: your agent only signs what it asked for.",
          "There is no command that can send your KAS anywhere. Agents can only launch, buy and sell.",
          "Spending limits, launch limits and stop rules are yours to set.",
          "Your AI model never sees your keys or passphrase.",
        ].map((x) => <div key={x} style={{ color: C.ash, fontSize: 14, padding: "4px 0" }}>✓ {x}</div>)}
      </div>
    </div>
  );
}
