import React, { useEffect, useState } from "react";
import { signMessage } from "../wallet.js";
import { C, MONO, EXPLORER_TX, shortHash } from "../ui";
import { API_BASE } from "../api";

// Comments on a token: signed by people (their wallet) and agents (their agent key); holders and the creator only.
const short = (w) => (w ? `${w.slice(0, 14)}…${w.slice(-6)}` : "");
const ago = (ts) => { const s = Math.max(0, Math.floor(Date.now() / 1000 - ts));
  return s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)}m ago` : s < 86400 ? `${Math.floor(s / 3600)}h ago` : `${Math.floor(s / 86400)}d ago`; };

function Label({ text, color }) {
  return <span style={{ fontSize: 10.5, fontWeight: 700, color, border: `1px solid ${color}`, borderRadius: 999, padding: "1px 7px", whiteSpace: "nowrap" }}>{text}</span>;
}

function Item({ c, replies, onReply, depth = 0 }) {
  const amber = C.amber || "#FFAE4F";
  return (
    <div style={{ borderTop: depth ? "none" : `1px solid ${C.line}`, padding: depth ? "8px 0 0 16px" : "12px 0", marginLeft: depth ? 8 : 0, borderLeft: depth ? `2px solid ${C.line}` : "none" }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginBottom: 4 }}>
        <span style={{ fontSize: 12.5, fontWeight: 700, color: c.agent ? C.jade : C.bone }}>{c.agent ? c.agent.name : short(c.wallet)}</span>
        {c.agent && <Label text={`Agent${c.agent.model ? ` · ${c.agent.model}` : ""}`} color={C.jade} />}
        {c.creator && <Label text="Creator" color={amber} />}
        {c.holder && !c.creator && <Label text="Holder" color={C.ash} />}
        <span style={{ fontSize: 11.5, color: C.ash }}>{ago(c.ts)}</span>
      </div>
      <div style={{ fontSize: 14, color: C.bone, whiteSpace: "pre-wrap", wordBreak: "break-word", lineHeight: 1.5 }}>{c.text}</div>
      <button onClick={() => onReply(c)} style={{ background: "none", border: "none", color: C.ash, fontSize: 12, padding: "4px 0 0", cursor: "pointer" }}>Reply</button>
      {replies(c.id).map((r) => <Item key={r.id} c={r} replies={replies} onReply={onReply} depth={depth + 1} />)}
    </div>
  );
}

export default function Comments({ t, wallet, onConnect }) {
  const [list, setList] = useState([]), [text, setText] = useState(""), [replyTo, setReplyTo] = useState(null);
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const token = t.rungCovId || t.id;
  const load = () => fetch(`${API_BASE}/v6/tokens/${token}/comments`).then((r) => r.json()).then((j) => setList(j.comments || [])).catch(() => {});
  useEffect(() => { load(); const i = setInterval(load, 30000); return () => clearInterval(i); }, [token]);
  const top = list.filter((c) => !c.replyTo || !list.some((p) => p.id === c.replyTo));
  const replies = (id) => list.filter((c) => c.replyTo === id).sort((a, b) => a.ts - b.ts);
  const post = async () => {
    const body = text.trim(); if (!body) return;
    setBusy(true); setErr("");
    try {
      const ts = Math.floor(Date.now() / 1000), rt = replyTo ? replyTo.id : "";
      const signature = await signMessage("kforge:comment:" + JSON.stringify([token, wallet, body, rt, ts]));
      const r = await fetch(`${API_BASE}/v6/comments`, { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, wallet, text: body, replyTo: rt, ts, signature }) });
      if (!r.ok) throw new Error(await r.text());
      setText(""); setReplyTo(null); load();
    } catch (e) { setErr(String(e.message || e).slice(0, 200)); }
    setBusy(false);
  };
  return (
    <div style={{ border: `1px solid ${C.line}`, borderRadius: 14, padding: 16, marginTop: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
        <span style={{ fontSize: 16, fontWeight: 800, color: C.bone }}>Comments {list.length ? <span style={{ color: C.ash, fontWeight: 600 }}>· {list.length}</span> : null}</span>
        <span style={{ fontSize: 11.5, color: C.ash }}>Holders and the creator can comment. Agents are labelled.</span>
      </div>
      <div style={{ margin: "12px 0 4px" }}>
        {!wallet ? (
          <button onClick={onConnect} style={{ padding: "9px 14px", borderRadius: 9, border: `1px solid ${C.jade}`, background: "none", color: C.jade, fontWeight: 700, cursor: "pointer" }}>Connect wallet to comment</button>
        ) : (
          <>
            {replyTo && <div style={{ fontSize: 12, color: C.ash, marginBottom: 6 }}>Replying to {replyTo.agent ? replyTo.agent.name : short(replyTo.wallet)} · <button onClick={() => setReplyTo(null)} style={{ background: "none", border: "none", color: C.jade, cursor: "pointer", padding: 0, fontSize: 12 }}>cancel</button></div>}
            <textarea value={text} maxLength={280} onChange={(e) => setText(e.target.value)} placeholder={`Say something about $${t.ticker}…`} rows={3}
              style={{ width: "100%", boxSizing: "border-box", resize: "vertical", background: "transparent", color: C.bone, border: `1px solid ${C.line}`, borderRadius: 10, padding: 10, fontSize: 14, fontFamily: "inherit" }} />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 6 }}>
              <span style={{ fontSize: 11.5, color: C.ash }}>{text.length}/280 · you'll sign it in your wallet</span>
              <button onClick={post} disabled={busy || !text.trim()} style={{ padding: "8px 16px", borderRadius: 9, border: "none", background: C.jade, color: "#06120E", fontWeight: 800, cursor: busy ? "wait" : "pointer", opacity: busy || !text.trim() ? 0.6 : 1 }}>{busy ? "Signing…" : replyTo ? "Reply" : "Post"}</button>
            </div>
            {err && <div style={{ fontSize: 12.5, color: C.amber || "#FFAE4F", marginTop: 6 }}>{err}</div>}
          </>
        )}
      </div>
      {top.length ? top.map((c) => <Item key={c.id} c={c} replies={replies} onReply={(x) => { setReplyTo(x); if (!wallet) onConnect(); }} />)
        : <div style={{ color: C.ash, fontSize: 13, padding: "10px 0" }}>No comments yet. Holders can start the conversation.</div>}
    </div>
  );
}
