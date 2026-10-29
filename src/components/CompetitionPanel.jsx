import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { signMessage } from "../wallet.js";
import { C, MONO, fmtKas } from "../ui";
import { useProfiles, WalletLabel } from "../profiles";

const API = import.meta.env.VITE_API_BASE || (import.meta.env.VITE_NETWORK === "mainnet" ? "https://api.kforge.xyz" : "https://api-test.kforge.xyz");

/**
 * The messages the creator signs. MUST match comp_message and the competition handler in
 * v6api.rs byte for byte. Publishing names the token and every term, including the banner
 * image, so a signature for one competition cannot publish another. Changing the image
 * later has its own message, so it can change nothing else.
 */
const compMessage = (token, starts, ends, metric, tiers, image) =>
  `kforge:competition:${token}:${starts}:${ends}:${metric}:` +
  tiers.map((t) => `${t.from}-${t.to}:${t.prize}`).join(",") + `:${image}`;
const imageMessage = (token, image) => `kforge:competition-image:${token}:${image}`;
const cancelMessage = (token) => `kforge:cancel-competition:${token}`;
const settleMessage = (token) => `kforge:settle-competition:${token}`;

const ord = (n) => {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};
const rankLabel = (t) => (t.from === t.to ? ord(t.from) : `${ord(t.from)} to ${ord(t.to)}`);
const imgUrl = (cid) => `${API}/img/${cid}`;

/** Local datetime string for an <input type="datetime-local">, in the user's own zone. */
const toLocalInput = (d) => {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

async function post(body) {
  const r = await fetch(`${API}/v6/competition`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error((await r.text()) || `HTTP ${r.status}`);
  return r.json();
}
const cancelled = (e) => /user rejected|denied|cancel/i.test(String(e?.message || e));

function useCountdown(target) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(iv);
  }, []);
  const ms = Math.max(0, target * 1000 - now);
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return { done: ms === 0, text: d > 0 ? `${d}d ${h}h ${m}m` : h > 0 ? `${h}h ${m}m ${s}s` : `${m}m ${s}s` };
}

/** Pick an image and upload it the same way the launch dialog does; reports the stored name. */
function ImagePicker({ value, onChange, disabled }) {
  const ref = useRef(null);
  const [state, setState] = useState({});   // { uploading, error, preview }
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) { setState({ error: "Please choose an image." }); return; }
    if (file.size > 5 * 1024 * 1024) { setState({ error: "Image must be under 5 MB." }); return; }
    const preview = URL.createObjectURL(file);
    setState({ uploading: true, preview });
    try {
      const fd = new FormData();
      fd.append("file", file);
      const r = await fetch(`${API}/upload/avatar`, { method: "POST", body: fd });
      if (!r.ok) throw new Error(await r.text());
      const { cid } = await r.json();
      setState({ preview });
      onChange(cid);
    } catch (err) {
      setState({ error: `Upload failed: ${String(err?.message || err)}` });
    }
  };
  const shown = state.preview || (value ? imgUrl(value) : "");
  return (
    <div>
      {shown && (
        <img src={shown} alt="" style={{ display: "block", width: "100%", maxHeight: 160, objectFit: "cover",
          borderRadius: 10, border: `1px solid ${C.line}`, marginBottom: 8, opacity: state.uploading ? 0.5 : 1 }} />
      )}
      <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
        <button type="button" onClick={() => ref.current?.click()} disabled={disabled || state.uploading} style={ghostBtn}>
          {state.uploading ? "Uploading…" : shown ? "Choose another image" : "Choose an image"}
        </button>
        {shown && !state.uploading && (
          <button type="button" onClick={() => { setState({}); onChange(""); }} disabled={disabled} style={{ ...linkBtn, color: C.red }}>Remove</button>
        )}
      </div>
      {state.error && <div style={{ color: C.red, fontSize: 12, marginTop: 6 }}>{state.error}</div>}
      <input ref={ref} type="file" accept="image/*" onChange={pick} style={{ display: "none" }} />
    </div>
  );
}

export default function CompetitionPanel({ t, wallet }) {
  const [data, setData] = useState(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const isCreator = wallet && t.creatorWallet && wallet === t.creatorWallet;

  const load = useCallback(() => {
    fetch(`${API}/v6/competition/${t.rungCovId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setData(d))
      .catch(() => {});
  }, [t.rungCovId]);

  useEffect(() => {
    load();
    const tick = () => { if (!document.hidden) load(); };
    document.addEventListener("visibilitychange", tick);
    const iv = setInterval(tick, 30000);
    return () => { clearInterval(iv); document.removeEventListener("visibilitychange", tick); };
  }, [load]);

  const comp = data?.competition;
  const standings = data?.standings || [];
  const nowS = Math.floor(Date.now() / 1000);
  const pending = comp && comp.startsAt > nowS;
  const live = comp && comp.startsAt <= nowS && comp.endsAt > nowS;
  const ended = comp && comp.endsAt <= nowS;

  // Cancel calls a running competition off; ending closes a finished one the creator has
  // paid out. Kasware's signature request is the confirmation.
  const finish = async (kind) => {
    setBusy(true); setErr("");
    try {
      const signature = await signMessage(kind === "settle" ? settleMessage(t.rungCovId) : cancelMessage(t.rungCovId));
      await post({ tokenId: t.rungCovId, wallet, signature, cancel: kind === "cancel", settle: kind === "settle" });
      setData(null); load();
    } catch (e) { setErr(cancelled(e) ? "You cancelled the wallet request." : String(e.message || e)); }
    finally { setBusy(false); }
  };

  const changeImage = async (image) => {
    setBusy(true); setErr("");
    try {
      const signature = await signMessage(imageMessage(t.rungCovId, image));
      await post({ tokenId: t.rungCovId, wallet, image, signature, setImage: true });
      load();
    } catch (e) { setErr(cancelled(e) ? "You cancelled the wallet request." : String(e.message || e)); }
    finally { setBusy(false); }
  };

  if (!comp && !isCreator) return null;

  return (
    <div id="kf-competition" style={{ background: C.panel, border: `1px solid ${live ? C.amber : C.line}`,
      borderRadius: 16, padding: 18, marginTop: 16, scrollMarginTop: 80 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between",
        gap: 12, flexWrap: "wrap", marginBottom: comp ? 14 : 0 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: C.bone }}>
          {comp ? "Trading competition" : "Run a competition"}
        </div>
        {isCreator && !editing && (
          <div style={{ display: "flex", gap: 14 }}>
            {(!comp || ended) && (
              <button onClick={() => setEditing(true)} style={linkBtn}>{comp ? "Start another" : "Set one up"}</button>
            )}
            {comp && ended && (
              <button onClick={() => finish("settle")} disabled={busy} style={linkBtn}>End competition</button>
            )}
            {comp && !ended && (
              <button onClick={() => finish("cancel")} disabled={busy} style={{ ...linkBtn, color: C.red }}>Cancel</button>
            )}
          </div>
        )}
      </div>

      {err && <div style={{ color: C.red, fontSize: 12.5, marginBottom: 10 }}>{err}</div>}

      {editing ? (
        <SetupForm t={t} wallet={wallet} onDone={() => { setEditing(false); load(); }} onCancel={() => setEditing(false)} />
      ) : comp ? (
        <Running comp={comp} standings={standings} wallet={wallet} pending={pending} live={live} ended={ended}
          isCreator={isCreator} busy={busy} onChangeImage={changeImage} />
      ) : (
        <p style={{ fontSize: 13, color: C.ash, lineHeight: 1.6, margin: "10px 0 0", maxWidth: "70ch" }}>
          Offer prizes to whoever trades your token most in a window you choose. Pay one place or fifty. A prize
          can be anything you like: KAS, your own token, merch, a whitelist spot or anything else. Add a banner
          image to draw traders in. KForge tracks the standings; you pay the winners yourself.
        </p>
      )}
    </div>
  );
}

function Running({ comp, standings, wallet, pending, live, ended, isCreator, busy, onChangeImage }) {
  const cd = useCountdown(pending ? comp.startsAt : comp.endsAt);
  const tiers = comp.tiers || [];
  const [newImage, setNewImage] = useState(null);   // a picked replacement, before it is signed

  const prizeFor = useMemo(() => (rank) => {
    const t = tiers.find((x) => rank >= x.from && rank <= x.to);
    return t ? t.prize : null;
  }, [tiers]);

  const profiles = useProfiles(standings.map((x) => x.wallet));
  const paidPlaces = tiers.reduce((n, t) => Math.max(n, t.to), 0);

  // only ranks inside a paying tier: the creator wants a list to pay from
  const downloadWinners = () => {
    const rows = standings.slice(0, paidPlaces).map((s, i) => {
      const rank = i + 1;
      const score = comp.metric === "volume" ? (s.volumeKas / 1e8).toFixed(8) : s.trades;
      return [rank, s.wallet, (prizeFor(rank) || "").replace(/"/g, '""'), score];
    });
    const head = ["rank", "wallet", "prize", comp.metric === "volume" ? "volume_kas" : "trades"];
    const csv = [head, ...rows].map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `kforge-${comp.metric}-winners-${new Date(comp.endsAt * 1000).toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      {comp.image && <img src={imgUrl(comp.image)} alt="" style={{ display: "block", width: "100%", maxHeight: 180,
        objectFit: "cover", borderRadius: 10, marginBottom: 12 }} />}

      {isCreator && !ended && (
        newImage === null ? (
          <button onClick={() => setNewImage(comp.image || "")} disabled={busy} style={{ ...linkBtn, marginBottom: 12 }}>
            {comp.image ? "Change image" : "Add a banner image"}
          </button>
        ) : (
          <div style={{ border: `1px solid ${C.line}`, borderRadius: 10, padding: 12, marginBottom: 12 }}>
            <ImagePicker value={newImage} onChange={setNewImage} disabled={busy} />
            <div style={{ display: "flex", gap: 12, alignItems: "center", marginTop: 10 }}>
              <button onClick={async () => { await onChangeImage(newImage); setNewImage(null); }}
                disabled={busy || newImage === (comp.image || "")} style={primaryBtn(busy || newImage === (comp.image || ""))}>
                {busy ? "Signing…" : "Sign and update"}
              </button>
              <button onClick={() => setNewImage(null)} style={linkBtn}>Cancel</button>
            </div>
          </div>
        )
      )}

      <div style={{ display: "flex", gap: 22, flexWrap: "wrap", marginBottom: 14, alignItems: "baseline" }}>
        <span>
          <span style={{ display: "block", fontSize: 11, color: C.ashDim, marginBottom: 3 }}>{pending ? "Starts in" : ended ? "Ended" : "Ends in"}</span>
          <span style={{ fontSize: 17, fontFamily: MONO, fontWeight: 700, color: ended ? C.ash : C.amber }}>
            {ended ? new Date(comp.endsAt * 1000).toLocaleDateString() : cd.text}
          </span>
        </span>
        <span>
          <span style={{ display: "block", fontSize: 11, color: C.ashDim, marginBottom: 3 }}>Scored on</span>
          <span style={{ fontSize: 14, fontFamily: MONO, color: C.bone }}>{comp.metric === "volume" ? "Volume traded" : "Number of trades"}</span>
        </span>
        <span>
          <span style={{ display: "block", fontSize: 11, color: C.ashDim, marginBottom: 3 }}>Places paid</span>
          <span style={{ fontSize: 14, fontFamily: MONO, color: C.bone }}>{paidPlaces}</span>
        </span>
      </div>

      <div style={{ display: "grid", gap: 5, marginBottom: 14 }}>
        {tiers.map((tier, i) => (
          <div key={i} style={{ display: "flex", gap: 12, alignItems: "baseline", fontSize: 13, fontFamily: MONO }}>
            <span style={{ color: C.ashDim, minWidth: 96 }}>{rankLabel(tier)}</span>
            <span style={{ color: C.amber }}>{tier.prize}</span>
          </div>
        ))}
      </div>

      {comp.note && <p style={{ fontSize: 13, color: C.ash, lineHeight: 1.6, margin: "0 0 14px", maxWidth: "72ch" }}>{comp.note}</p>}

      {pending ? (
        <div style={{ fontSize: 13, color: C.ashDim, padding: "8px 0" }}>
          Standings open when it starts, {new Date(comp.startsAt * 1000).toLocaleString()}.
        </div>
      ) : standings.length === 0 ? (
        <div style={{ fontSize: 13, color: C.ashDim, padding: "8px 0" }}>No trades in the window yet. First to trade leads.</div>
      ) : (
        <div style={{ border: `1px solid ${C.line}`, borderRadius: 11, overflow: "hidden" }}>
          {standings.map((s, i) => {
            const rank = i + 1;
            const prize = prizeFor(rank);
            const mine = s.wallet === wallet;
            return (
              <div key={s.wallet} style={{ display: "flex", alignItems: "center", gap: 12, padding: "9px 13px",
                borderTop: i === 0 ? "none" : `1px solid ${C.line}`, background: mine ? "rgba(0,207,155,.05)" : "transparent" }}>
                <span style={{ minWidth: 22, fontSize: 12.5, fontFamily: MONO, color: prize ? C.amber : C.ashDim }}>{rank}</span>
                <span style={{ flex: 1, minWidth: 150 }}><WalletLabel wallet={s.wallet} profiles={profiles} you={mine} /></span>
                {prize && <span style={{ fontSize: 11.5, fontFamily: MONO, color: C.amber, minWidth: 92, textAlign: "right" }}>{prize}</span>}
                <span style={{ fontSize: 12.5, fontFamily: MONO, color: C.bone, minWidth: 92, textAlign: "right" }}>
                  {comp.metric === "volume" ? `${fmtKas(s.volumeKas, 0)} KAS` : `${s.trades} trades`}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {isCreator && standings.length > 0 && (
        <button onClick={downloadWinners} style={{ ...ghostBtn, marginTop: 12 }}>Download winners (CSV)</button>
      )}

      <p style={{ fontSize: 11.5, color: C.ashDim, marginTop: 12, lineHeight: 1.55 }}>
        Run by the token's creator, who pays the prizes directly. KForge shows the standings from on-chain trades
        and nothing else: it does not hold the prizes and cannot guarantee payment.
      </p>
    </>
  );
}

function SetupForm({ t, wallet, onDone, onCancel }) {
  const now = new Date();
  const [startsAt, setStartsAt] = useState(toLocalInput(new Date(now.getTime() + 3600000)));
  const [endsAt, setEndsAt] = useState(toLocalInput(new Date(now.getTime() + 7 * 86400000)));
  const [metric, setMetric] = useState("volume");
  const [note, setNote] = useState("");
  const [image, setImage] = useState("");
  const [tiers, setTiers] = useState([{ from: 1, to: 1, prize: "" }]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  // tiers run contiguously from first place: each starts where the last ended
  const relink = (next) => {
    for (let j = 1; j < next.length; j++) {
      next[j].from = next[j - 1].to + 1;
      if (next[j].to < next[j].from) next[j].to = next[j].from;
    }
    return next;
  };
  const addTier = () => { const last = tiers[tiers.length - 1]; const from = last ? last.to + 1 : 1; setTiers([...tiers, { from, to: from, prize: "" }]); };
  const setTier = (i, patch) => setTiers(relink(tiers.map((x, j) => (j === i ? { ...x, ...patch } : x))));
  const removeTier = (i) => { const next = relink(tiers.filter((_, j) => j !== i)); setTiers(next.length ? next : [{ from: 1, to: 1, prize: "" }]); };

  const submit = async () => {
    setErr("");
    const s = Math.floor(new Date(startsAt).getTime() / 1000);
    const e = Math.floor(new Date(endsAt).getTime() / 1000);
    if (!s || !e || e <= s) { setErr("The end must come after the start."); return; }
    if (e * 1000 <= Date.now()) { setErr("The end is in the past."); return; }
    if (tiers.some((x) => !x.prize.trim())) { setErr("Every place needs a prize."); return; }
    const clean = tiers.map((x) => ({ from: Number(x.from), to: Number(x.to), prize: x.prize.trim() }));
    setBusy(true);
    try {
      const signature = await signMessage(compMessage(t.rungCovId, s, e, metric, clean, image));
      await post({ tokenId: t.rungCovId, wallet, tiers: clean, metric, startsAt: s, endsAt: e, note: note.trim(), image, signature });
      onDone();
    } catch (e2) { setErr(cancelled(e2) ? "You cancelled the wallet request." : String(e2.message || e2)); }
    finally { setBusy(false); }
  };

  return (
    <div style={{ display: "grid", gap: 14, marginTop: 6 }}>
      <div>
        <span style={lblText}>Banner image (optional, shown at the top of your token's page)</span>
        <ImagePicker value={image} onChange={setImage} disabled={busy} />
      </div>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <label style={{ display: "block", flex: 1, minWidth: 190 }}>
          <span style={lblText}>Starts</span>
          <input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} style={inp} />
        </label>
        <label style={{ display: "block", flex: 1, minWidth: 190 }}>
          <span style={lblText}>Ends</span>
          <input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} style={inp} />
        </label>
      </div>

      <div>
        <span style={lblText}>Scored on</span>
        <div style={{ display: "flex", background: C.panel2, borderRadius: 8, padding: 3, gap: 2, width: "fit-content" }}>
          {[["volume", "Volume traded"], ["trades", "Number of trades"]].map(([k, l]) => (
            <button key={k} type="button" onClick={() => setMetric(k)} style={{
              fontSize: 12.5, fontWeight: 600, padding: "6px 14px", borderRadius: 6, border: "none", cursor: "pointer",
              background: metric === k ? C.jadeDim : "transparent", color: metric === k ? C.jade : C.ash,
            }}>{l}</button>
          ))}
        </div>
      </div>

      <div>
        <span style={lblText}>Prizes: anything you like, such as KAS, tokens, merch or access</span>
        <div style={{ display: "grid", gap: 7 }}>
          {tiers.map((tier, i) => (
            <div key={i} style={{ display: "flex", gap: 7, alignItems: "center" }}>
              <input type="number" min={tier.from} value={tier.to}
                onChange={(e) => setTier(i, { to: Math.max(tier.from, Number(e.target.value)) })}
                style={{ ...inp, width: 74 }} title="paid down to this place" />
              <span style={{ fontSize: 12, color: C.ashDim, minWidth: 86, fontFamily: MONO }}>{rankLabel(tier)}</span>
              <input value={tier.prize} onChange={(e) => setTier(i, { prize: e.target.value })} maxLength={120}
                placeholder="500 KAS, 1M tokens, merch, a whitelist spot…" style={{ ...inp, flex: 1 }} />
              {tiers.length > 1 && i === tiers.length - 1 && (
                <button type="button" onClick={() => removeTier(i)} style={{ ...linkBtn, color: C.red }}>Remove</button>
              )}
            </div>
          ))}
        </div>
        <button type="button" onClick={addTier} style={{ ...linkBtn, color: C.jade, marginTop: 8 }}>Add another place</button>
      </div>

      <label style={{ display: "block" }}>
        <span style={lblText}>Note (optional)</span>
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={400} placeholder="How you'll pay, any conditions…" style={inp} />
      </label>

      {err && <div style={{ color: C.red, fontSize: 12.5 }}>{err}</div>}

      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <button onClick={submit} disabled={busy} style={primaryBtn(busy)}>{busy ? "Signing…" : "Sign and publish"}</button>
        <button type="button" onClick={onCancel} style={linkBtn}>Cancel</button>
      </div>
      <p style={{ fontSize: 11.5, color: C.ashDim, lineHeight: 1.55, margin: 0 }}>
        You'll sign a message proving you're the creator. Nothing is spent and the prizes stay in your wallet: paying
        the winners is up to you. Terms can't be changed once published, only cancelled; the banner image can be
        changed at any time.
      </p>
    </div>
  );
}

const linkBtn = { background: "none", border: "none", padding: 0, cursor: "pointer", color: C.ash, fontSize: 12.5, fontFamily: "inherit" };
const ghostBtn = { background: "none", border: `1px solid ${C.line}`, borderRadius: 9, padding: "8px 15px", color: C.bone,
  fontSize: 12.5, cursor: "pointer", fontFamily: "inherit" };
const primaryBtn = (disabled) => ({
  background: disabled ? C.panel2 : `linear-gradient(180deg,${C.jadeLight},${C.jadeDeep})`, color: disabled ? C.ash : C.base,
  border: "none", borderRadius: 9, padding: "10px 18px", fontSize: 13.5, fontWeight: 700, cursor: disabled ? "default" : "pointer",
});
const lblText = { display: "block", fontSize: 11.5, color: C.ash, marginBottom: 6 };
const inp = { background: C.base, border: `1px solid ${C.line}`, borderRadius: 9, padding: "9px 11px", color: C.bone,
  fontSize: 13.5, fontFamily: "inherit", outline: "none", width: "100%", boxSizing: "border-box", colorScheme: "dark" };
