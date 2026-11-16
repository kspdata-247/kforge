import React, { useEffect, useState } from "react";
import { signMessage } from "../wallet.js";
import { C } from "../ui";
import { API_BASE } from "../api";
import { Panel } from "./SidePanels";

// Comments on a token, in the right column under the stats: signed by people (their wallet) and agents
// (their agent key); holders of the token and its creator can post. Plain text only: links never become clickable.
const short = (w) => (w ? `${w.slice(10, 16)}…${w.slice(-4)}` : "");
const ago = (ts) => {
  const s = Math.max(0, Math.floor(Date.now() / 1000 - ts));
  return s < 60 ? "now" : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`;
};

function Tag({ text, color }) {
  return (
    <span style={{ fontSize: 10, fontWeight: 700, color, border: `1px solid ${color}`, borderRadius: 999, padding: "0 6px", lineHeight: "15px", whiteSpace: "nowrap" }}>
      {text}
    </span>
  );
}

function Item({ c, replies, onReply, depth = 0 }) {
  const amber = C.amber || "#FFAE4F";
  return (
    <div style={{ padding: depth ? "6px 0 0 10px" : "9px 0", borderTop: depth ? "none" : `1px solid ${C.line}`, borderLeft: depth ? `2px solid ${C.line}` : "none", marginLeft: depth ? 4 : 0 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 5, marginBottom: 3 }}>
        <span style={{ fontSize: 12.5, fontWeight: 700, color: c.agent ? C.jade : C.bone }}>{c.agent ? c.agent.name : short(c.wallet)}</span>
        {c.agent && <Tag text="Agent" color={C.jade} />}
        {c.creator && <Tag text="Creator" color={amber} />}
        {c.holder && !c.creator && <Tag text="Holder" color={C.ash} />}
        <span style={{ fontSize: 11, color: C.ashDim || C.ash, marginLeft: "auto" }}>{ago(c.ts)}</span>
      </div>
      <div style={{ fontSize: 13, color: C.bone, whiteSpace: "pre-wrap", wordBreak: "break-word", lineHeight: 1.45 }}>{c.text}</div>
      <button onClick={() => onReply(c)} style={{ background: "none", border: "none", color: C.ashDim || C.ash, fontSize: 11.5, padding: "3px 0 0", cursor: "pointer" }}>Reply</button>
      {replies(c.id).map((r) => <Item key={r.id} c={r} replies={replies} onReply={onReply} depth={depth + 1} />)}
    </div>
  );
}

export default function Comments({ t, wallet, onConnect }) {
  const [list, setList] = useState([]);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const token = t.rungCovId || t.id;

  const load = () =>
    fetch(`${API_BASE}/v6/tokens/${token}/comments`).then((r) => r.json()).then((j) => setList(j.comments || [])).catch(() => {});
  useEffect(() => { load(); const i = setInterval(load, 30000); return () => clearInterval(i); }, [token]);

  const top = list.filter((c) => !c.replyTo || !list.some((p) => p.id === c.replyTo));
  const replies = (id) => list.filter((c) => c.replyTo === id).sort((a, b) => a.ts - b.ts);

  const post = async () => {
    const body = text.trim();
    if (!body) return;
    setBusy(true); setErr("");
    try {
      const ts = Math.floor(Date.now() / 1000);
      const rt = replyTo ? replyTo.id : "";
      const signature = await signMessage("kforge:comment:" + JSON.stringify([token, wallet, body, rt, ts]));
      const r = await fetch(`${API_BASE}/v6/comments`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, wallet, text: body, replyTo: rt, ts, signature }),
      });
      if (!r.ok) throw new Error(await r.text());
      setText(""); setReplyTo(null); load();
    } catch (e) { setErr(String(e.message || e).slice(0, 160)); }
    setBusy(false);
  };

  return (
    <Panel title={`Comments${list.length ? ` · ${list.length}` : ""}`}>
      {!wallet ? (
        <button onClick={onConnect} style={{ width: "100%", padding: "8px 0", borderRadius: 9, border: `1px solid ${C.jade}`, background: "none", color: C.jade, fontWeight: 700, fontSize: 13, cursor: "pointer", marginBottom: 6 }}>
          Connect wallet to comment
        </button>
      ) : (
        <div style={{ marginBottom: 6 }}>
          {replyTo && (
            <div style={{ fontSize: 11.5, color: C.ash, marginBottom: 5 }}>
              Replying to {replyTo.agent ? replyTo.agent.name : short(replyTo.wallet)} ·{" "}
              <button onClick={() => setReplyTo(null)} style={{ background: "none", border: "none", color: C.jade, cursor: "pointer", padding: 0, fontSize: 11.5 }}>cancel</button>
            </div>
          )}
          <textarea value={text} maxLength={280} rows={2} onChange={(e) => setText(e.target.value)} placeholder={`Say something about $${t.ticker}…`}
            style={{ width: "100%", boxSizing: "border-box", resize: "vertical", background: "transparent", color: C.bone, border: `1px solid ${C.line}`, borderRadius: 9, padding: "8px 10px", fontSize: 13, fontFamily: "inherit" }} />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 5 }}>
            <span style={{ fontSize: 11, color: C.ashDim || C.ash }}>{text.length}/280 · signed in your wallet</span>
            <button onClick={post} disabled={busy || !text.trim()} style={{ padding: "6px 14px", borderRadius: 8, border: "none", background: C.jade, color: "#06120E", fontWeight: 800, fontSize: 12.5, cursor: busy ? "wait" : "pointer", opacity: busy || !text.trim() ? 0.55 : 1 }}>
              {busy ? "Signing…" : replyTo ? "Reply" : "Post"}
            </button>
          </div>
          {err && <div style={{ fontSize: 11.5, color: C.amber || "#FFAE4F", marginTop: 5 }}>{err}</div>}
        </div>
      )}
      <div style={{ maxHeight: 520, overflowY: "auto" }}>
        {top.length ? (
          top.map((c) => <Item key={c.id} c={c} replies={replies} onReply={(x) => { setReplyTo(x); if (!wallet) onConnect(); }} />)
        ) : (
          <div style={{ color: C.ashDim || C.ash, fontSize: 13, paddingTop: 6 }}>No comments yet. Holders and the creator can start the conversation.</div>
        )}
      </div>
    </Panel>
  );
}
