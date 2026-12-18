import KforgeCard from "./components/KforgeCard.jsx";
import React, { useState, useEffect, useCallback } from "react";
import AddTokenModal from "./AddTokenModal.jsx";
import { getTokens, getImported, hasApi } from "./api";
import { C, MONO } from "./ui";
import { RungLadder } from "./components/Bits";
import Explore from "./components/Explore";
import Portfolio from "./components/Portfolio";
import CreatorPage from "./components/CreatorPage";
import { captureRef } from "./referral";
import Leaderboard from "./components/Leaderboard";
import TokenPage from "./components/TokenPage";
import Footer from "./components/Footer.jsx";
import HowPage from "./pages/HowPage.jsx";
import DocsPage from "./pages/DocsPage.jsx";
import TermsPage from "./pages/TermsPage.jsx";
import PrivacyPage from "./pages/PrivacyPage.jsx";
import AnalyticsPage from "./pages/AnalyticsPage.jsx";
import AgentsPage, { AgentBadge, ScopeBar, AgentBoard } from "./components/AgentsPage.jsx";
import HomeLanes from "./components/HomeLanes.jsx";
import AgentSetup from "./components/AgentSetup.jsx";
import AgentGuide from "./components/AgentGuide.jsx";
// KForge Agents: only in builds with VITE_AGENTS=1 (the private testnet preview); nothing changes otherwise
const AGENTS = import.meta.env.VITE_AGENTS === "1";
// Imported-token pools (pool7): the "Add token" form, testnet only for now
const IMPORTS = import.meta.env.VITE_NETWORK !== "mainnet";
const AGENTS_API = import.meta.env.VITE_API_BASE || (import.meta.env.VITE_NETWORK === "mainnet" ? "https://api.kforge.xyz" : "https://api-test.kforge.xyz");
import LaunchModal from "./LaunchModal.jsx";
import WalletModal from "./WalletModal.jsx";
import { reconnect, connectWallet, switchToTestnet, getNetwork, disconnectWallet, onAccountsChanged } from "./wallet.js";

/* Content pages: one route each, linkable like every other view. */
const CONTENT_VIEWS = ["how", "docs", "terms", "privacy", "analytics"];

/* map the API's TokenView (snake_case) onto the UI shape.
   NOTE: sold / curveSupply stay in covenant STEPS here — every component
   converts to real tokens via toTokens() at render time. Raw token amounts
   (pool reserves, burned) are already real tokens and are kept as-is. */
/* An imported token's pool (pool7) shaped like any other token: opened by its pool id, always in the pool phase. */
function fromImported(v) {
  const kas = v.kasReserve || 0, tok = v.tokenReserve || 0;
  return {
    id: v.poolCovId, name: v.name || "Unnamed", ticker: v.ticker || "", desc: v.desc || "", image: v.image || "",
    x: v.x || "", tg: v.tg || "", web: v.web || "", creatorWallet: "",
    rungCovId: v.poolCovId, tokenCovId: v.tokenCovId || "", launchTxid: v.createTxid,
    phase: "Graduated", sold: 0, curveSupply: 0,
    poolReserveRaw: tok, accumulated: 0, poolKas: kas, poolTok: tok, burned: 0,
    base: 0, slope: 0, feeBps: 100, volume24h: 0, trades24h: 0,
    pricePerLot: tok > 0 ? Math.floor((kas * 1_000_000) / tok) : null, marketCap: null,
    change24h: null, change5m: null, change1h: null, change6h: null, holders: 0, initialBuy: null,
    feesOwed: v.feesOwed || 0, vaultOwed: v.vaultOwed || 0,
    fairLaunchWindowStart: 0, fairLaunchWindowEnd: 0, fairLaunchLots: 0, fairLaunchWalletCap: 0, fairLaunchDistributed: false,
    imported: true, unlockTime: v.unlockTime || 0, owner: v.owner || "", closed: !!v.closed,
  };
}

function fromApi(v) {
  const pool = v.pool || null;
  const phase = pool ? "Graduated" : (v.sold >= v.curveSupply ? "Terminal" : "OnCurve");
  return {
    id: v.rungCovId,
    name: v.name || "Unnamed",
    ticker: v.ticker || "",
    desc: v.desc || "",
    image: v.image || "",
    x: v.x || "",
    tg: v.tg || "",
    web: v.web || "",
    creatorWallet: v.creatorAddress || "",
    rungCovId: v.rungCovId,
    tokenCovId: v.tokenCovId || "",
    launchTxid: v.launchTxid,
    phase,
    sold: v.sold,                       // steps
    curveSupply: v.curveSupply,         // steps
    poolReserveRaw: pool ? pool.tokenReserve : 0,  // real tokens
    accumulated: pool ? 0 : (v.curveValue || 0),   // sompi held by the curve
    poolKas: pool ? pool.kasReserve : 0,           // sompi
    poolTok: pool ? pool.tokenReserve : 0,         // real tokens
    burned: v.burned || 0,              // real tokens
    base: v.base,
    slope: v.slope,
    feeBps: 100,
    volume24h: v.volume24h || 0,
    trades24h: v.trades24h || 0,
    pricePerLot: v.pricePerLot ?? null, // sompi, from the API (curve or pool)
    marketCap: v.marketCap ?? null,     // sompi, from the API (curve or pool)
    change24h: typeof v.change24h === "number" ? v.change24h : null,
    change5m: typeof v.change5m === "number" ? v.change5m : null,
    change1h: typeof v.change1h === "number" ? v.change1h : null,
    change6h: typeof v.change6h === "number" ? v.change6h : null,
    holders: v.holders || 0,
    initialBuy: v.initialBuy || null,
    feesOwed: v.feesOwed || 0,
    vaultOwed: pool ? pool.vaultOwed : (v.vaultOwed || 0),
    fairLaunchWindowStart: 0, fairLaunchWindowEnd: 0, fairLaunchLots: 0, fairLaunchWalletCap: 0, fairLaunchDistributed: false,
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
  if (AGENTS && kind === "agents" && arg === "setup") return { view: "setup" };
  if (AGENTS && kind === "agents" && arg === "guide") return { view: "guide" };
  if (AGENTS && kind === "creators") return { view: "creators" };
  if (AGENTS && kind === "agents") return { view: "agents" };
  if (AGENTS && kind === "agent" && arg) return { view: "agent", agentId: decodeURIComponent(arg) };
  if (kind === "leaderboard") return { view: "leaderboard" };
  if (kind === "portfolio") return { view: "portfolio" };
  if (CONTENT_VIEWS.includes(kind)) return { view: kind };
  return { view: "home" };
}

export default function App() {
  const initial = readHash();
  const [view, setView] = useState(initial.view);
  const [activeId, setActiveId] = useState(initial.id || null);
  const [creatorWallet, setCreatorWallet] = useState(initial.wallet || null);
  const [agentId, setAgentId] = useState(initial.agentId || null);
  const [agentTokens, setAgentTokens] = useState([]);
  const [scope, setScope] = useState("all"); // Leaderboard and Analytics: all, creators or agents
  const [wallet, setWallet] = useState(null);
  const [walletErr, setWalletErr] = useState("");
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [adding, setAdding] = useState(false);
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
    return Promise.all([getTokens(), getImported()])
      .then(([rows, imp]) => {
        if (!Array.isArray(rows)) return;
        const imported = Array.isArray(imp) ? imp.filter((x) => !x.closed).map(fromImported) : [];
        setTokens([...rows.map(fromApi), ...imported]);
      })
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
      const wantMainnet = import.meta.env.VITE_NETWORK === "mainnet";
      // ask the wallet to switch when it is on the other network than this build targets
      if (net && (wantMainnet ? String(net).includes("testnet") : !String(net).includes("testnet"))) await switchToTestnet(providerId);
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
      view === "setup" ? "#/agents/setup" :
      view === "guide" ? "#/agents/guide" :
      view === "creators" ? "#/creators" :
      view === "agents" ? "#/agents" :
      view === "agent" && agentId ? `#/agent/${encodeURIComponent(agentId)}` :
      view === "leaderboard" ? "#/leaderboard" :
      view === "portfolio" ? "#/portfolio" :
      CONTENT_VIEWS.includes(view) ? `#/${view}` : "#/";
    if (window.location.hash !== want) window.history.replaceState(null, "", want);
  }, [view, activeId, creatorWallet, agentId]);

  // browser back / forward
  useEffect(() => {
    const onPop = () => {
      const h = readHash();
      setView(h.view);
      setActiveId(h.id || null);
      setCreatorWallet(h.wallet || null);
      setAgentId(h.agentId || null);
    };
    window.addEventListener("hashchange", onPop);
    return () => window.removeEventListener("hashchange", onPop);
  }, []);

  const open = (t) => { setActiveId(t.rungCovId); setView("token"); window.scrollTo(0, 0); };
  const openCreator = (w) => { setCreatorWallet(w); setView("creator"); window.scrollTo(0, 0); };
  const nav = (v) => { setView(v); window.scrollTo(0, 0); };
  const active = tokens.find((t) => t.rungCovId === activeId) || agentTokens.find((t) => t.rungCovId === activeId);
  const openAgent = (id) => { setAgentId(id); setView("agent"); window.scrollTo(0, 0); };
  // agent tokens, kept separate from the human list (only with VITE_AGENTS=1)
  useEffect(() => {
    if (!AGENTS) return;
    const f = () => fetch(`${AGENTS_API}/v6/agents/tokens`).then((r) => r.json()).then((list) => setAgentTokens(Array.isArray(list) ? list.map((x) => ({ ...fromApi(x), agent: x.agent })) : [])).catch(() => {});
    f(); const t = setInterval(f, 15000); return () => clearInterval(t);
  }, []);

  return (
    <div style={{ minHeight: "100vh", background: C.base, color: C.bone, fontFamily: "'Inter',system-ui,sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap');
        * { -webkit-font-smoothing: antialiased; }
        ::selection { background: ${C.jadeDim}; color: ${C.jadeLight}; }
        body { margin: 0; }
        table tr { transition: background .12s ease; }
        @media (max-width: 900px) {
          body { overflow-x: clip; }
          .kf-nav { margin-bottom: 16px !important; }
          .kf-nav-row { flex-wrap: wrap; row-gap: 6px; padding: 10px 14px !important; }
          .kf-nav-items { display: contents !important; }
          .kf-nav-actions { order: 1; margin-left: auto; gap: 8px !important; }
          .kf-nav-actions button { padding: 8px 12px !important; font-size: 13px !important; }
          .kf-nav-links { order: 2; width: 100%; overflow-x: auto; flex-wrap: nowrap; gap: 6px !important;
            scrollbar-width: none; -webkit-overflow-scrolling: touch; margin: 0 -14px; padding: 0 14px; }
          .kf-nav-links::-webkit-scrollbar { display: none; }
          .kf-nav-links > * { flex-shrink: 0; }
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

      {import.meta.env.VITE_NETWORK !== "mainnet" && (
        <div style={{ background: C.amberDeep, color: C.base, padding: "8px 16px", textAlign: "center", fontSize: 13.5, fontWeight: 700 }}>
          TESTNET: tokens here have no value. The live site is{" "}
          <a href="https://kforge.xyz" style={{ color: C.base, textDecoration: "underline" }}>kforge.xyz</a>.
        </div>
      )}

      {/* nav */}
      <nav className="kf-nav" style={{
        position: "sticky", top: 0, zIndex: 40, background: "rgba(13,19,17,.85)",
        backdropFilter: "blur(12px)", borderBottom: `1px solid ${C.line}`, marginBottom: 32,
      }}>
        <div className="kf-nav-row" style={{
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
          <div className="kf-nav-items" style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div className="kf-nav-links" style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {AGENTS && (
              <button onClick={() => { setView("home"); window.scrollTo(0, 0); }} style={{
                background: "none", border: "none",
                color: view === "home" ? C.jade : C.ash,
                padding: "9px 6px", cursor: "pointer", fontSize: 14, fontWeight: 600,
              }}>Home</button>
            )}
            {AGENTS && (
              <button onClick={() => { setView("creators"); window.scrollTo(0, 0); }} style={{
                background: "none", border: "none",
                color: view === "creators" ? C.jade : C.ash,
                padding: "9px 6px", cursor: "pointer", fontSize: 14, fontWeight: 600,
              }}>Creators</button>
            )}
            {AGENTS && (
              <button onClick={() => { setView("agents"); window.scrollTo(0, 0); }} style={{
                background: "none", border: "none",
                color: view === "agents" || view === "agent" ? C.jade : C.ash,
                padding: "9px 6px", cursor: "pointer", fontSize: 14, fontWeight: 600,
              }}>Agents</button>
            )}
            <button onClick={() => setView("leaderboard")} style={{
              background: "none", border: "none",
              color: view === "leaderboard" ? C.jade : C.ash,
              padding: "9px 6px", cursor: "pointer", fontSize: 14, fontWeight: 600,
            }}>Leaderboard</button>
            <button onClick={() => { setView("analytics"); window.scrollTo(0, 0); }} style={{
              background: "none", border: "none",
              color: view === "analytics" ? C.jade : C.ash,
              padding: "9px 6px", cursor: "pointer", fontSize: 14, fontWeight: 600,
            }}>Analytics</button>
            {AGENTS && (
              <button onClick={() => { setView("setup"); window.scrollTo(0, 0); }} style={{
                background: "none", color: C.jade, border: `1px solid ${C.jade}`, borderRadius: 10,
                padding: "8px 14px", cursor: "pointer", fontSize: 14, fontWeight: 700, whiteSpace: "nowrap",
              }}>⚡ Run an agent</button>
            )}
            {wallet && (
              <button onClick={() => setView("portfolio")} style={{
                background: "none", border: "none",
                color: view === "portfolio" ? C.jade : C.ash,
                padding: "9px 6px", cursor: "pointer", fontSize: 14, fontWeight: 600,
              }}>Portfolio</button>
            )}
            {IMPORTS && (
              <button onClick={() => setAdding(true)} style={{
                background: "none", border: "none", color: C.ash,
                padding: "9px 6px", cursor: "pointer", fontSize: 14, fontWeight: 600, whiteSpace: "nowrap",
              }}>Add token</button>
            )}
            </div>
            <div className="kf-nav-actions" style={{ display: "flex", alignItems: "center", gap: 12 }}>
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
        </div>
      </nav>

      {["home", "portfolio", "leaderboard", "analytics"].includes(view) && <KforgeCard tokens={tokens} kasUsd={kasUsd} onOpen={open} />}
      {view === "home" && (
        <div style={{ maxWidth: 1180, margin: "0 auto", padding: "0 24px 80px" }}>
          <div style={{ padding: "20px 0 28px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ width: 7, height: 7, borderRadius: 4, background: C.jade, boxShadow: `0 0 8px ${C.jade}`, flexShrink: 0 }} />
              <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0, letterSpacing: "-0.02em", color: C.bone }}>
                Launch fair.{" "}
                <span style={{
                  background: `linear-gradient(120deg,${C.jadeLight},${C.amber})`,
                  WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
                }}>Trade permissionless.</span>
              </h1>
              <span style={{ fontSize: 11, color: C.ashDim, display: "none" }}>Kaspa covenants · no admin key · ownerless pools</span>
            </div>
            {!AGENTS && (
              <button onClick={() => setLaunching(true)} style={{
                padding: "10px 22px", borderRadius: 10, border: "none", cursor: "pointer",
                fontSize: 14, fontWeight: 700, color: C.base, whiteSpace: "nowrap",
                background: `linear-gradient(180deg,${C.amberLight},${C.amberDeep})`,
                boxShadow: `0 0 20px ${C.amberDim}`,
              }}>⚒ Forge a token</button>
            )}
          </div>

          {AGENTS
            ? <HomeLanes creators={tokens} agents={agentTokens} C={C} onOpen={open} onSeeCreators={() => nav("creators")} onSeeAgents={() => nav("agents")} onRunAgent={() => nav("setup")} onForge={() => setLaunching(true)} />
            : <Explore tokens={tokens} loading={loading} onOpen={open} onForge={() => setLaunching(true)} kasUsd={kasUsd} />}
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

      {AGENTS && (view === "leaderboard" || view === "analytics") && <ScopeBar scope={scope} setScope={setScope} C={C} />}
      {AGENTS && view === "leaderboard" && scope === "agents" && <AgentBoard C={C} onOpenAgent={openAgent} />}
      {view === "leaderboard" && (
        <Leaderboard kasUsd={kasUsd} scope={AGENTS ? scope : "creators"}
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
      {AGENTS && view === "token" && active && active.agent && <AgentBadge token={active} C={C} onOpenAgent={openAgent} />}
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

      {view === "how" && <HowPage onNav={nav} onLaunch={() => setLaunching(true)} />}
      {view === "docs" && <DocsPage onNav={nav} />}
      {view === "terms" && <TermsPage onNav={nav} />}
      {view === "privacy" && <PrivacyPage onNav={nav} />}
      {view === "analytics" && <AnalyticsPage onNav={nav} kasUsd={kasUsd} tokens={tokens} scope={AGENTS ? scope : "creators"} />}
      {AGENTS && view === "setup" && <AgentSetup C={C} onBack={() => nav("agents")} onGuide={() => nav("guide")} />}
      {AGENTS && view === "guide" && <AgentGuide C={C} onBack={() => nav("setup")} />}
      {AGENTS && view === "creators" && (
        <div style={{ maxWidth: 1180, margin: "0 auto", padding: "28px 24px" }}>
          <h1 style={{ margin: "0 0 6px" }}>Creators</h1>
          <div style={{ color: C.ash, marginBottom: 16 }}>Tokens launched by people.</div>
          <Explore tokens={tokens} loading={loading} onOpen={open} onForge={() => setLaunching(true)} kasUsd={kasUsd} />
        </div>
      )}
      {AGENTS && (view === "agents" || view === "agent") && (
        <AgentsPage agentId={view === "agent" ? agentId : null} tokens={agentTokens} C={C} kasUsd={kasUsd}
          onOpenToken={open} onOpenAgent={openAgent} onBack={() => setView("agents")} />
      )}

      {showWalletModal && <WalletModal onClose={() => setShowWalletModal(false)} onSelect={handleWalletSelect} error={walletErr} />}
      {adding && <AddTokenModal wallet={wallet} onClose={() => setAdding(false)} onDone={() => load()} />}
      {launching && (
        <LaunchModal
          onClose={() => setLaunching(false)}
          apiBase={import.meta.env.VITE_API_BASE || (import.meta.env.VITE_NETWORK === "mainnet" ? "https://api.kforge.xyz" : "https://api-test.kforge.xyz")}
          wallet={wallet}
          onConnect={connect}
          onLaunched={(tokenId) => {
            load().then(() => { setActiveId(tokenId); setView("token"); });
          }}
        />
      )}

      <Footer onNav={nav} onLaunch={() => setLaunching(true)} wallet={wallet} />
    </div>
  );
}
