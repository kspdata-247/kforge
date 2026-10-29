import { sendKaspa, signMessage } from "../wallet.js";
import React, { useEffect, useState, useRef } from "react";
import { C, MONO } from "../ui";

const API = import.meta.env.VITE_API_BASE || (import.meta.env.VITE_NETWORK === "mainnet" ? "https://api.kforge.xyz" : "https://api-test.kforge.xyz");

/** MUST match profile_set in v6api.rs, or the signature will not verify. It covers the picture
 *  too, so a signed profile cannot be replayed with someone else's image. */
const profileMessage = (wallet, handle, avatar) => `kforge:profile:${wallet}:${handle}:${avatar}`;

/**
 * Set a display name and picture for your own wallet.
 *
 * A handle never replaces the address anywhere it is shown — it sits alongside it. That
 * is deliberate: a name is a convenience, the address is the identity, and someone
 * reading a leaderboard should be able to see when a familiar name is on an unfamiliar
 * address.
 */
export default function ProfileEditor({ wallet }) {
  const [handle, setHandle] = useState("");
  const [avatar, setAvatar] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!wallet) return;
    fetch(`${API}/v6/profile/${encodeURIComponent(wallet)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => { if (p) { setHandle(p.handle || ""); setAvatar(p.avatar || ""); } })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [wallet]);

  const pickAvatar = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr(""); setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const r = await fetch(`${API}/upload/avatar`, { method: "POST", body: fd });
      if (!r.ok) throw new Error(r.status === 413 ? "Image is too large (5MB max)"
                                                 : `Upload failed (${r.status})`);
      const j = await r.json();
      setAvatar(j.cid);
    } catch (e2) { setErr(String(e2.message || e2)); }
    finally { setBusy(false); }
  };

  const save = async () => {
    const h = handle.trim();
    setErr(""); setSaved(false);
    if (h.length < 3 || h.length > 20) { setErr("Between 3 and 20 characters."); return; }
    if (!/^[A-Za-z0-9_]+$/.test(h)) { setErr("Letters, numbers and underscores only."); return; }
    setBusy(true);
    try {
      const signature = await signMessage(profileMessage(wallet, h, avatar || ""));
      const r = await fetch(`${API}/v6/profile`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wallet, handle: h, avatar: avatar || "", signature }),
      });
      if (!r.ok) throw new Error((await r.text()) || `HTTP ${r.status}`);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e2) { setErr(String(e2.message || e2)); }
    finally { setBusy(false); }
  };

  if (!wallet || !loaded) return null;

  return (
    <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 14,
      padding: "14px 16px", marginBottom: 20 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        {avatar
          ? <img src={`${API}/img/${avatar}`} alt="" width={30} height={30}
              style={{ borderRadius: 8, objectFit: "cover" }} />
          : <div style={{ width: 30, height: 30, borderRadius: 8, background: C.base,
              border: `1px solid ${C.line}` }} />}
        <span style={{ fontSize: 13.5, color: C.bone, flex: 1, minWidth: 120 }}>
          {handle ? `@${handle}` : "No display name set"}
        </span>
        <button onClick={() => setOpen((v) => !v)} style={{
          background: "none", border: "none", padding: 0, cursor: "pointer",
          color: C.ash, fontSize: 12.5,
        }}>{open ? "Close" : handle ? "Edit" : "Set one"}</button>
      </div>

      {open && (
        <div style={{ display: "grid", gap: 11, marginTop: 14 }}>
          <label style={{ display: "block" }}>
            <span style={{ display: "block", fontSize: 11.5, color: C.ash, marginBottom: 5 }}>
              Display name
            </span>
            <input value={handle} onChange={(e) => setHandle(e.target.value)} maxLength={20}
              placeholder="satoshi_k" style={{
                background: C.base, border: `1px solid ${C.line}`, borderRadius: 9,
                padding: "9px 11px", color: C.bone, fontSize: 13.5, width: "100%",
                fontFamily: "inherit", outline: "none",
              }} />
          </label>

          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <input ref={fileRef} type="file" accept="image/*" onChange={pickAvatar}
              style={{ display: "none" }} />
            <button onClick={() => fileRef.current?.click()} disabled={busy} style={{
              background: "none", border: `1px solid ${C.line}`, borderRadius: 9,
              padding: "8px 14px", color: C.bone, fontSize: 12.5, cursor: "pointer",
              fontFamily: "inherit",
            }}>{avatar ? "Change picture" : "Add a picture"}</button>
            {avatar && (
              <button onClick={() => setAvatar("")} style={{
                background: "none", border: "none", padding: 0, cursor: "pointer",
                color: C.ashDim, fontSize: 12.5,
              }}>Remove</button>
            )}
          </div>

          {err && <div style={{ color: C.red, fontSize: 12.5 }}>{err}</div>}

          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <button onClick={save} disabled={busy} style={{
              background: C.jade, color: "#04120D", border: "none", borderRadius: 9,
              padding: "9px 17px", fontSize: 13.5, fontWeight: 700,
              cursor: busy ? "default" : "pointer", opacity: busy ? 0.6 : 1,
            }}>{busy ? "Working…" : "Sign and save"}</button>
            {saved && <span style={{ color: C.jade, fontSize: 12.5 }}>Saved</span>}
          </div>

          <p style={{ fontSize: 11.5, color: C.ashDim, lineHeight: 1.55, margin: 0 }}>
            Shown next to your address on leaderboards, holder lists and competition
            standings — never instead of it. You'll sign a message to prove the wallet is
            yours; nothing is spent.
          </p>
        </div>
      )}
    </div>
  );
}
