import React from "react";
import { helpLink } from "../support";
import { C } from "../ui";
import { RungLadder } from "./Bits";

const NETWORK = import.meta.env.VITE_NETWORK || "testnet-10";
const IS_MAINNET = NETWORK === "mainnet";

/* One footer for every page. In-app links switch the view; external ones open normally. */
export default function Footer({ onNav, onLaunch, wallet }) {
  const col = { display: "flex", flexDirection: "column", gap: 9, minWidth: 140 };
  const head = { fontSize: 11, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase", color: C.ashDim, marginBottom: 2 };
  const link = { fontSize: 13.5, color: C.ash, textDecoration: "none", background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left", fontFamily: "inherit" };
  const go = (view) => (e) => { e.preventDefault(); onNav(view); };
  const In = ({ view, children }) => (
    <a href={`#/${view === "home" ? "" : view}`} onClick={go(view)} style={link}
      onMouseEnter={(e) => (e.currentTarget.style.color = C.bone)} onMouseLeave={(e) => (e.currentTarget.style.color = C.ash)}>{children}</a>
  );
  const Out = ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer" style={link}
      onMouseEnter={(e) => (e.currentTarget.style.color = C.bone)} onMouseLeave={(e) => (e.currentTarget.style.color = C.ash)}>{children}</a>
  );

  return (
    <footer style={{ borderTop: `1px solid ${C.line}`, marginTop: 56, background: "rgba(13,19,17,.6)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px 28px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 32 }}>
          <div style={{ maxWidth: 320 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <RungLadder progress={0.66} graduated size={24} />
              <span style={{ fontSize: 17, fontWeight: 800, color: C.bone, letterSpacing: "-0.02em" }}>KForge</span>
            </div>
            <p style={{ fontSize: 13, color: C.ash, lineHeight: 1.6, margin: "12px 0 0" }}>
              Fair launches on Kaspa. Every token starts on a bonding curve and ends in a pool nobody owns.
            </p>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, marginTop: 14, padding: "5px 10px",
              border: `1px solid ${C.line}`, borderRadius: 20, fontSize: 12, color: IS_MAINNET ? C.jade : C.amber }}>
              <span style={{ width: 6, height: 6, borderRadius: 3, background: IS_MAINNET ? C.jade : C.amber }} />
              {IS_MAINNET ? "Kaspa mainnet" : `Kaspa ${NETWORK} · tokens carry no value`}
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 40 }}>
            <div style={col}>
              <div style={head}>App</div>
              <In view="home">Explore</In>
              <In view="leaderboard">Leaderboard</In>
              <In view="portfolio">Portfolio</In>
              <In view="analytics">Analytics</In>
              <button onClick={onLaunch} style={link}
                onMouseEnter={(e) => (e.currentTarget.style.color = C.bone)} onMouseLeave={(e) => (e.currentTarget.style.color = C.ash)}>Forge a token</button>
            </div>
            <div style={col}>
              <div style={head}>Learn</div>
              <In view="how">How it works</In>
              <In view="docs">Docs &amp; API</In>
            </div>
            <div style={col}>
              <div style={head}>Legal</div>
              <In view="terms">Terms</In>
              <In view="privacy">Privacy</In>
            </div>
            <div style={col}>
              <div style={head}>Community</div>
              <Out href="https://x.com/KForge_xyz">X</Out>
              <Out href="https://t.me/+SiuBEPnQhroxYzY8">Telegram</Out>
              {/* the link is rebuilt on click, so the message carries the current page, wallet and last error */}
              <div style={{ display: "contents" }} onClickCapture={(e) => { const a = e.target.closest("a"); if (a) a.href = helpLink({ wallet }); }}>
                <Out href="https://t.me/kforge_support">Support</Out>
              </div>
            </div>
          </div>
        </div>
        <div style={{ borderTop: `1px solid ${C.line}`, marginTop: 32, paddingTop: 18, display: "flex",
          flexWrap: "wrap", justifyContent: "space-between", gap: 12 }}>
          <p style={{ fontSize: 12, color: C.ashDim, lineHeight: 1.6, margin: 0, maxWidth: 820 }}>
            You sign every transaction in your own wallet, and once the Kaspa network accepts it, it cannot be reversed.
            Tokens are created by users, not by KForge: prices can swing sharply and a token can lose all of its value.
            KForge never holds your funds or keys, and offers no warranty or financial advice. Only trade what you can
            afford to lose, and make sure using KForge is lawful where you are.
          </p>
          <span style={{ fontSize: 12, color: C.ashDim }}>© {new Date().getFullYear()} KForge</span>
        </div>
      </div>
    </footer>
  );
}
