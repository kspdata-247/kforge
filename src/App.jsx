import React, { useState, useEffect, useCallback } from "react";
import { getTokens, hasApi } from "./api";
import { C, MONO } from "./ui";
import { RungLadder } from "./components/Bits";
import Explore from "./components/Explore";
import Portfolio from "./components/Portfolio";
import CreatorPage from "./components/CreatorPage";
import { captureRef } from "./referral";
import Leaderboard from "./components/Leaderboard";
import TokenPage from "./components/TokenPage";
import LaunchModal from "./LaunchModal.jsx";
import WalletModal from "./WalletModal.jsx";
import { reconnect, connectWallet, switchToTestnet, getNetwork, disconnectWallet, onAccountsChanged } from "./wallet.js";

/* map the API's TokenView (snake_case) onto the UI shape.
   NOTE: sold / curveSupply stay in covenant STEPS here — every component
   converts to real tokens via toTokens() at render time. Raw token amounts
   (pool reserves, burned) are already real tokens and are kept as-is. */
function fromApi(v) {
  return {
    id: v.id,
    name: v.name || "Unnamed",
    ticker: v.ticker || "",
    desc: (v.descriptor && v.descriptor.desc) || "",
    image: v.image || "",
    x: (v.descriptor && v.descriptor.x) || "",
    tg: (v.descriptor && v.descriptor.tg) || "",
    web: (v.descriptor && v.descriptor.web) || "",
    creatorWallet: (v.descriptor && v.descriptor.creator_wallet) || "",
    rungCovId: v.rung_cov_id,
    tokenCovId: v.token_cov_id || "",
    launchTxid: v.launch_txid,
    phase: v.phase,
    sold: v.sold,                       // steps
    curveSupply: v.curve_supply,        // steps
    poolReserveRaw: v.pool_reserve,     // real tokens
    accumulated: v.accumulated,         // sompi
    poolKas: v.pool_kas,                // sompi
    poolTok: v.pool_tok,                // real tokens
    burned: v.burned,                   // real tokens
    base: v.base,
    slope: v.slope,
    feeBps: v.fee_bps || 100,
    volume24h: v.volume24h || 0,
    trades24h: v.trades24h || 0,
    holders: v.holders || 0,
    fairLaunchWindowStart: v.fairLaunchWindowStart || 0,
    fairLaunchWindowEnd: v.fairLaunchWindowEnd || 0,
    fairLaunchLots: v.fairLaunchLots || 0,
    fairLaunchWalletCap: v.fairLaunchWalletCap || 0,
    fairLaunchDistributed: v.fairLaunchDistributed || false,
  };
}

// Nothing in the app was linkable: every visitor landed on home regardless of URL,
// so a creator could not share their token page and back navigation did nothing.
// A hash is enough here — no router, no server rewrites.
function readHash() {
  // a promoter's link carries ?ref= inside the hash; remember it before parsing
  captureRef(window.location.hash);
  // strip any query first: a promoter's link carries ?ref= after the token id, and
  // leaving it attached makes the id match no token
  const raw = (window.location.hash || "").replace(/^#\/?/, "");
  const h = raw.split("?")[0];
  const [kind, arg] = h.split("/");
  if (kind === "token" && arg) return { view: "token", id: decodeURIComponent(arg) };
  if (kind === "creator" && arg) return { view: "creator", wallet: decodeURIComponent(arg) };
  if (kind === "leaderboard") return { view: "leaderboard" };
  if (kind === "portfolio") return { view: "portfolio" };
  return { view: "home" };
}

export default function App() {
  const initial = readHash();
  const [view, setView] = useState(initial.view);
  const [activeId, setActiveId] = useState(initial.id || null);
  const [creatorWallet, setCreatorWallet] = useState(initial.wallet || null);
  const [wallet, setWallet] = useState(null);
  const [walletErr, setWalletErr] = useState("");
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);

  const [kasUsd, setKasUsd] = useState(0);
  useEffect(() => {
    const fetchRate = () =>
      fetch("https://api.coingecko.com/api/v3/simple/price?ids=kaspa&vs_currencies=usd")
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => { const v = j?.kaspa?.usd; if (v) setKasUsd(v); })
        .catch(() => {});
    fetchRate();
    const iv = setInterval(fetchRate, 300000);
    return () => clearInterval(iv);
  }, []);

  const load = useCallback(() => {
    if (!hasApi()) { setLoading(false); return Promise.resolve(); }
    return getTokens()
      .then((rows) => { if (Array.isArray(rows)) setTokens(rows.map(fromApi)); })
      .catch((e) => console.warn("tokens fetch failed:", e))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
    // A background tab polling every 12s served no one and accounted for most of the
    // request volume. Poll only while visible, and refresh once on return so the page
    // is current when someone comes back to it.
    const tick = () => { if (!document.hidden) load(); };
    const onVisible = () => { if (!document.hidden) load(); };
    document.addEventListener("visibilitychange", onVisible);
    const iv = setInterval(tick, 15000);
    return () => { clearInterval(iv); document.removeEventListener("visibilitychange", onVisible); };
  }, [load]);

  // reconnect silently using saved wallet provider
  useEffect(() => {
    reconnect().then(a => { if (a) setWallet(a); }).catch(() => {});
  }, []);

  // listen for account changes
  useEffect(() => {
    const off = onAccountsChanged((accs) => {
      if (accs && accs[0]) setWallet(accs[0]);
      else { setWallet(""); disconnectWallet(); }
    });
    return off;
  }, []);

  const connect = () => {
    setWalletErr("");
    setShowWalletModal(true);
  };

  const handleWalletSelect = async (providerId) => {
    setWalletErr("");
    try {
      const addr = await connectWallet(providerId);
      const net = await getNetwork(providerId);
      if (net && !String(net).includes("testnet")) await switchToTestnet(providerId);
      setWallet(addr);
      setShowWalletModal(false);
    } catch (e) {
      setWalletErr(`Connection failed: ${e.message || e}`);
    }
  };

  // keep the address bar in step with the view, so every page can be linked to
  useEffect(() => {
    const want =
      view === "token" && activeId ? `#/token/${activeId}` :
      view === "creator" && creatorWallet ? `#/creator/${encodeURIComponent(creatorWallet)}` :
      view === "leaderboard" ? "#/leaderboard" :
      view === "portfolio" ? "#/portfolio" : "#/";
    if (window.location.hash !== want) window.history.replaceState(null, "", want);
  }, [view, activeId, creatorWallet]);

  // browser back / forward
  useEffect(() => {
    const onPop = () => {
      const h = readHash();
      setView(h.view);
      setActiveId(h.id || null);
      setCreatorWallet(h.wallet || null);
    };
    window.addEventListener("hashchange", onPop);
    return () => window.removeEventListener("hashchange", onPop);
  }, []);

  const open = (t) => { setActiveId(t.rungCovId); setView("token"); window.scrollTo(0, 0); };
  const openCreator = (w) => { setCreatorWallet(w); setView("creator"); window.scrollTo(0, 0); };
  const active = tokens.find((t) => t.rungCovId === activeId);

  return (
    <div style={{ minHeight: "100vh", background: C.base, color: C.bone, fontFamily: "'Inter',system-ui,sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap');
        * { -webkit-font-smoothing: antialiased; }
        ::selection { background: ${C.jadeDim}; color: ${C.jadeLight}; }
        body { margin: 0; }
        table tr { transition: background .12s ease; }
        @media (max-width: 900px) {
          .kf-detail-grid { grid-template-columns: 1fr !important; }
          .kf-hero-strip { grid-template-columns: 1fr !important; }
        }
      `}</style>

      {walletErr && (
        <div onClick={() => setWalletErr("")} style={{
          position: "fixed", top: 0, left: 0, right: 0, zIndex: 1000,
          background: C.amberDeep, color: C.base, padding: "10px 16px", textAlign: "center",
          fontSize: 14, fontWeight: 600, cursor: "pointer",
        }}>{walletErr} ✕</div>
      )}

      {/* ambient glow */}
      <div style={{ position: "fixed", top: -160, right: -120, width: 480, height: 480, opacity: 0.55,
        background: `radial-gradient(circle, ${C.amberDim}, transparent 70%)`, pointerEvents: "none" }} />
      <div style={{ position: "fixed", bottom: -200, left: -140, width: 520, height: 520, opacity: 0.45,
        background: `radial-gradient(circle, ${C.jadeDim}, transparent 70%)`, pointerEvents: "none" }} />

      {/* nav */}
      <nav style={{
        position: "sticky", top: 0, zIndex: 40, background: "rgba(13,19,17,.85)",
        backdropFilter: "blur(12px)", borderBottom: `1px solid ${C.line}`, marginBottom: 32,
      }}>
        <div style={{
          maxWidth: 1180, margin: "0 auto", padding: "14px 24px",
          display: "flex", alignItems: "center", justifyContent: "space-between",
        }}>
          <button onClick={() => setView("home")} style={{
            background: "none", border: "none", cursor: "pointer",
            display: "flex", alignItems: "center", gap: 11,
          }}>
            <RungLadder progress={0.66} graduated size={28} />
            <span style={{ fontSize: 19, fontWeight: 800, color: C.bone, letterSpacing: "-0.02em" }}>KForge</span>
          </button>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button onClick={() => setView("leaderboard")} style={{
              background: "none", border: "none",
              color: view === "leaderboard" ? C.jade : C.ash,
              padding: "9px 6px", cursor: "pointer", fontSize: 14, fontWeight: 600,
            }}>Leaderboard</button>
            {wallet && (
              <button onClick={() => setView("portfolio")} style={{
                background: "none", border: "none",
                color: view === "portfolio" ? C.jade : C.ash,
                padding: "9px 6px", cursor: "pointer", fontSize: 14, fontWeight: 600,
              }}>Portfolio</button>
            )}
            <button onClick={() => setLaunching(true)} style={{
              background: "none", border: `1px solid ${C.line}`, color: C.bone,
              padding: "9px 16px", borderRadius: 9, cursor: "pointer", fontSize: 14, fontWeight: 600,
            }}>Forge token</button>
            {wallet ? (
              <div style={{ position: "relative", display: "inline-block" }}
                onMouseEnter={e => e.currentTarget.querySelector(".disc-btn").style.opacity = "1"}
                onMouseLeave={e => e.currentTarget.querySelector(".disc-btn").style.opacity = "0"}>
                <button style={{
                  padding: "9px 18px", borderRadius: 9, border: "none", cursor: "pointer",
                  fontSize: 13, fontWeight: 700, color: C.base,
                  background: `linear-gradient(180deg,${C.jadeLight},${C.jadeDeep})`,
                  fontFamily: MONO,
                }}>{wallet.slice(0, 10) + "…" + wallet.slice(-4)}</button>
                <button className="disc-btn" onClick={() => { disconnectWallet(); setWallet(""); }} style={{
                  position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
                  borderRadius: 9, border: "none", cursor: "pointer",
                  background: "rgba(20,10,10,.92)", color: "#ff6b6b",
                  fontSize: 12, fontWeight: 700, opacity: 0,
                  transition: "opacity .15s", letterSpacing: ".5px",
                }}>Disconnect</button>
              </div>
            ) : (
              <button onClick={connect} style={{
                padding: "9px 18px", borderRadius: 9, border: "none", cursor: "pointer",
                fontSize: 14, fontWeight: 700, color: C.base,
                background: `linear-gradient(180deg,${C.jadeLight},${C.jadeDeep})`,
              }}>Connect</button>
            )}
          </div>
        </div>
      </nav>

      {view === "home" && (
        <div style={{ maxWidth: 1180, margin: "0 auto", padding: "0 24px 80px" }}>
          <div style={{ padding: "16px 0 36px", maxWidth: 700 }}>
            <div style={{
              display: "inline-flex", alignItems: "center", gap: 8, background: C.panel,
              border: `1px solid ${C.line}`, borderRadius: 100, padding: "6px 14px", marginBottom: 20,
            }}>
              <span style={{ width: 7, height: 7, borderRadius: 4, background: C.jade, boxShadow: `0 0 8px ${C.jade}` }} />
              <span style={{ fontSize: 12.5, color: C.ash }}>Live on Kaspa testnet-10 · fully on-chain</span>
            </div>
            <h1 style={{ fontSize: 46, fontWeight: 800, lineHeight: 1.06, margin: "0 0 16px", letterSpacing: "-0.03em", color: C.bone }}>
              Fair launches that{" "}
              <span style={{
                background: `linear-gradient(120deg,${C.jadeLight},${C.amber})`,
                WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
              }}>no one controls.</span>
            </h1>
            <p style={{ fontSize: 16.5, color: C.ash, lineHeight: 1.6, margin: "0 0 26px" }}>
              A launchpad and DEX built entirely from Kaspa covenants. Tokens climb a bonding curve
              and graduate into an ownerless pool. No admin key, no sequencer, no custody.
            </p>
            <button onClick={() => setLaunching(true)} style={{
              padding: "13px 24px", borderRadius: 11, border: "none", cursor: "pointer",
              fontSize: 15, fontWeight: 700, color: C.base,
              background: `linear-gradient(180deg,${C.amberLight},${C.amberDeep})`,
              boxShadow: `0 0 28px ${C.amberDim}`,
            }}>Forge a token</button>
          </div>

          <h2 style={{ fontSize: 20, fontWeight: 800, color: C.bone, margin: "0 0 16px" }}>Explore</h2>
          <Explore tokens={tokens} loading={loading} onOpen={open} onForge={() => setLaunching(true)} kasUsd={kasUsd} />
        </div>
      )}

      {view === "portfolio" && (
        <>
          <div style={{ maxWidth: 1180, margin: "0 auto", padding: "0 24px" }}>
            <h1 style={{ fontSize: 26, fontWeight: 800, color: C.bone, margin: "0 0 20px", letterSpacing: "-0.02em" }}>
              Portfolio
            </h1>
          </div>
          <Portfolio wallet={wallet} kasUsd={kasUsd} onConnect={connect} tokens={tokens}
            onOpenToken={(t) => open(t)}
            onOpenCreator={(w) => { setCreatorWallet(w); setView("creator"); window.scrollTo(0, 0); }} />
        </>
      )}

      {view === "leaderboard" && (
        <Leaderboard kasUsd={kasUsd}
          onOpenToken={(id) => { setActiveId(id); setView("token"); window.scrollTo(0, 0); }}
          onOpenCreator={(w) => { setCreatorWallet(w); setView("creator"); window.scrollTo(0, 0); }}
          onBack={() => setView("home")} />
      )}
      {view === "creator" && creatorWallet && (
        <CreatorPage
          wallet={creatorWallet}
          kasUsd={kasUsd}
          onOpenToken={(id) => { setActiveId(id); setView("token"); window.scrollTo(0, 0); }}
          onBack={() => window.history.length > 1 ? window.history.back() : setView("home")}
        />
      )}
      {view === "token" && active && (
        <TokenPage t={active} kasUsd={kasUsd} wallet={wallet} onConnect={connect}
          onBack={() => setView("home")} onRefresh={load}
          onOpenCreator={(w) => { setCreatorWallet(w); setView("creator"); window.scrollTo(0, 0); }} />
      )}
      {view === "token" && !active && (
        <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px", color: C.ash }}>
          Token not found.{" "}
          <button onClick={() => setView("home")} style={{
            background: "none", border: "none", color: C.jade, cursor: "pointer", fontSize: "inherit",
          }}>Back to Explore</button>
        </div>
      )}

      {showWalletModal && <WalletModal onClose={() => setShowWalletModal(false)} onSelect={handleWalletSelect} error={walletErr} />}
      {launching && (
        <LaunchModal
          onClose={() => setLaunching(false)}
          apiBase={import.meta.env.VITE_API_BASE || "https://api-test.kforge.xyz"}
          wallet={wallet}
          onConnect={connect}
          onLaunched={(tokenId) => {
            load().then(() => { setActiveId(tokenId); setView("token"); });
          }}
        />
      )}

      <footer style={{ borderTop: `1px solid ${C.line}`, marginTop: 40 }}>
        <div style={{
          maxWidth: 1180, margin: "0 auto", padding: "24px", display: "flex",
          justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <RungLadder progress={0.66} graduated size={20} />
            <span style={{ fontSize: 13, color: C.ash }}>
              Running on Kaspa testnet-10. Tokens here carry no value.
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <a href="https://kforge.xyz" style={{ fontSize: 13, color: C.ash, textDecoration: "none" }}>
              kforge.xyz
            </a>
            <a href="https://kforge.xyz/docs.html" style={{ fontSize: 13, color: C.ash, textDecoration: "none" }}>
              Docs
            </a>
            <a href="https://kforge.xyz/how.html" style={{ fontSize: 13, color: C.ash, textDecoration: "none" }}>
              How it works
            </a>
            <a href="https://kforge.xyz/terms.html" style={{ fontSize: 13, color: C.ash, textDecoration: "none" }}>
              Terms
            </a>
            <a href="https://x.com/KForge_xyz" target="_blank" rel="noreferrer"
               style={{ fontSize: 13, color: C.ash, textDecoration: "none" }}>
              X
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
