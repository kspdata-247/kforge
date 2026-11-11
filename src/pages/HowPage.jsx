import React from "react";
import { C, MONO } from "../ui";
import PageShell from "./PageShell.jsx";

const P = ({ children }) => <p style={{ color: C.ash, maxWidth: "68ch", marginTop: 12, fontSize: 15, lineHeight: 1.7 }}>{children}</p>;
const B = ({ children }) => <b style={{ color: C.bone, fontWeight: 600 }}>{children}</b>;
const H4 = ({ children }) => <h4 style={{ fontSize: 15.5, fontWeight: 700, color: C.bone, margin: "24px 0 4px", letterSpacing: "-0.02em" }}>{children}</h4>;

function Section({ id, n, title, children }) {
  return (
    <section id={id} style={{ borderTop: `1px solid ${C.line}`, padding: "40px 0 8px", marginTop: 36 }}>
      <h2 style={{ fontSize: "clamp(1.3rem,3vw,1.75rem)", fontWeight: 800, letterSpacing: "-0.045em", color: C.bone, margin: 0 }}>
        {n && <span style={{ fontFamily: MONO, fontSize: ".62em", color: C.jade, marginRight: 10, verticalAlign: ".18em" }}>{n}</span>}
        {title}
      </h2>
      {children}
    </section>
  );
}

function Figs({ items }) {
  return (
    <div style={{ marginTop: 22, display: "grid", gridTemplateColumns: `repeat(${items.length},minmax(0,1fr))`, gap: 1,
      background: C.line, border: `1px solid ${C.line}`, borderRadius: 12, overflow: "hidden" }}>
      {items.map(([k, v, s]) => (
        <div key={k} style={{ background: C.base, padding: "16px 18px" }}>
          <div style={{ fontSize: 12.5, color: C.ash }}>{k}</div>
          <div style={{ marginTop: 3, fontFamily: MONO, fontWeight: 700, fontSize: 18, color: C.bone }}>{v}</div>
          <div style={{ fontSize: 12.5, color: C.ash }}>{s}</div>
        </div>
      ))}
    </div>
  );
}

const STAGES = [
  ["01", "Forge", "Launch a token in under a minute. KForge charges nothing.", "forge"],
  ["02", "Curve", "The price rises with every million tokens sold.", "curve"],
  ["03", "Graduation", "At 650M sold, the curve becomes a pool.", "graduation"],
  ["04", "Pool", "Open trading, with fees shared with the creator.", "pool"],
];

export default function HowPage({ onNav, onLaunch }) {
  const jump = (id) => (e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const btn = (primary) => ({
    padding: "11px 20px", borderRadius: 10, cursor: "pointer", fontSize: 14, fontWeight: 700,
    border: primary ? "none" : `1px solid ${C.line}`, color: primary ? C.base : C.bone,
    background: primary ? `linear-gradient(180deg,${C.amberLight},${C.amberDeep})` : "none",
  });
  return (
    <PageShell kicker="How it works" title="How KForge works"
      lede="Every token starts on a bonding curve and ends in a pool nobody owns. Scripts on Kaspa hold the funds and enforce the price, the fee and the supply at every step, so nothing depends on trusting us.">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 14 }}>
        {STAGES.map(([n, t, d, id], i) => (
          <a key={n} href={`#${id}`} onClick={jump(id)} style={{ display: "block", textDecoration: "none", background: C.panel,
            border: `1px solid ${C.line}`, borderRadius: 12, padding: "16px 16px 18px", position: "relative" }}>
            <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 12.5, color: i === 3 ? C.amber : C.jade }}>{n}</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: C.bone, marginTop: 6, letterSpacing: "-0.03em" }}>{t}</div>
            <div style={{ fontSize: 13, color: C.ash, marginTop: 4, lineHeight: 1.5 }}>{d}</div>
            <span style={{ position: "absolute", top: 16, right: 16, width: 14, height: 14, borderRadius: 4, background: i === 3 ? C.amber : C.jade }} />
          </a>
        ))}
      </div>

      <Section id="forge" n="01" title="Forging a token">
        <P>Anyone can forge a token. You give it a name, a ticker, an image and optional social links, and name the
          wallet that will receive your creator rewards. Forging is free: KForge charges nothing, and your wallet
          pays the small network fee for the two transactions that create the token.</P>
        <Figs items={[["Supply", "1,000,000,000", "fixed for every token"], ["On the curve", "650,000,000", "sold to buyers"], ["Held for the pool", "350,000,000", "paired at graduation"]]} />
        <P>There is no pre-mine and no allocation for the creator. If you want your own token, you buy it on the curve
          like everyone else, at the same price. Your reward wallet is <B>fixed when you forge</B> and written into
          the contracts: nobody can redirect your rewards later, including us. Every token is a standard KCC-20 token,
          held on your own key and visible in any KCC-20 wallet.</P>
      </Section>

      <Section id="curve" n="02" title="The bonding curve">
        <P>The curve sells 650 million tokens in 650 steps of one million. Each step costs a little more than the one
          before, so the price is set by how much has sold, not by an order book or by anyone's decision. You can buy
          on the curve, or sell back to it, at any time before graduation. The smallest trade is one step.</P>
        <Figs items={[["First step", (import.meta.env.VITE_NETWORK === "mainnet" ? "62.5 KAS" : "6.25 KAS"), "per million tokens"], ["Last step", (import.meta.env.VITE_NETWORK === "mainnet" ? "~164 KAS" : "~16.4 KAS"), "per million tokens"], ["Raised by graduation", (import.meta.env.VITE_NETWORK === "mainnet" ? "~73,600 KAS" : "~7,360 KAS"), "across all 650 steps"]]} />
        <P>Every curve trade pays a <B>1% fee</B>, and one step in every hundred bought is <B>burned</B>, permanently
          reducing supply. The KAS paid in stays in the curve's script and becomes the pool's liquidity at graduation;
          nobody can withdraw it.</P>
      </Section>

      <Section id="graduation" n="03" title="Graduation">
        <P>When the last of the 650 million tokens sells, the curve is complete. Graduation moves everything the curve
          raised, together with the 350 million tokens held back, into a new pool. The script checks that the pool
          receives exactly those reserves, that it holds the token and no look-alike, and that it owns its tokens, so
          graduation cannot be short-changed or redirected.</P>
        <P>Anyone can trigger graduation once a curve is full, and KForge does it automatically within seconds if
          nobody has. The curve then closes for good, and trading continues in the pool.</P>
      </Section>

      <Section id="pool" n="04" title="The pool">
        <P>A graduated token trades in a constant-product pool, the same model as the largest exchanges: the price moves
          with the balance of KAS and tokens in it. The pool has <B>no owner and no admin key</B>. Its script checks
          every swap exactly, with no rounding in anyone's favour, at any trade size.</P>
        <ul style={{ marginTop: 12, paddingLeft: 20, color: C.ash, maxWidth: "68ch", fontSize: 15, lineHeight: 1.7 }}>
          <li><B>1% fee on every swap</B>, accrued in the pool and paid out like every KForge fee (below).</li>
          <li><B>A 1,000 KAS floor.</B> The pool's KAS can never be drained below 1,000, so a token always keeps a working market.</li>
          <li><B>Buybacks.</B> A tenth of every fee builds up in the pool; at 100 KAS it buys the token from the pool and burns it.</li>
        </ul>
      </Section>

      <Section id="fees" title="Fees at a glance">
        <P>Fees are written into each token's contracts when it is forged and cannot be changed afterwards, by anyone.</P>
        <div style={{ marginTop: 18, border: `1px solid ${C.line}`, borderRadius: 12, overflow: "hidden" }}>
          {[["Where", "Fee", "Where it goes"],
            ["Forging", "Free", "KForge charges nothing; your wallet pays the network fee"],
            ["Curve trades", "1%", "40% creator · 40% protocol · 10% buyback · 10% $KFORGE buyback and burn. Also one step in every hundred bought is burned."],
            ["Pool swaps", "1%", "40% creator · 40% protocol · 10% buyback · 10% $KFORGE buyback and burn"],
            ["Network fees", "Yours", "Paid by the wallet that trades, inside the same transaction"]].map((r, i) => (
            <div key={r[0]} style={{ display: "grid", gridTemplateColumns: "1fr .5fr 2.4fr", gap: 12, padding: "12px 16px",
              background: i === 0 ? C.panel : C.base, borderTop: i ? `1px solid ${C.line}` : "none",
              fontSize: i === 0 ? 12 : 14, color: i === 0 ? C.ash : C.bone, fontWeight: i === 0 ? 700 : 400 }}>
              <span>{r[0]}</span><span style={{ fontFamily: i ? MONO : "inherit" }}>{r[1]}</span><span style={{ color: i ? C.ash : C.ash }}>{r[2]}</span>
            </div>
          ))}
        </div>
        <P>Fees accrue inside the curve or pool rather than being paid on every trade. Once at least 10 KAS is owed,
          anyone can trigger a payout and KForge does it automatically: the protocol's half and the creator's 40% go
          straight to their wallets. Protocol revenue is what funds <B>$KFORGE</B>.</P>
      </Section>

      <Section id="trading" title="How a trade works, without custody">
        <P>You never hand your funds to us. You trade by signing in your own wallet, and the outcome is enforced by
          scripts on Kaspa, not by our servers.</P>
        <H4>Sign in your wallet</H4>
        <P>With a wallet that signs Kaspa transactions, such as KasWare or Kaspire, KForge prepares the trade and your wallet
          shows it to you and signs it: one transaction, sent from your own wallet. Buys, sells, pool swaps and merging
          your holdings all work this way.</P>
        <P>Our backend <B>cannot change the terms, take your funds, or redirect your tokens</B>: the scripts
          holding them only allow the outcomes above, and every transaction is checked before it is sent.</P>
      </Section>

      <Section id="growing" title="Growing a token">
        <H4>Competitions</H4>
        <P>Creators can offer prizes to their token's most active traders over a window they choose. A prize can be
          anything: KAS, your own token, merch, a whitelist spot. KForge tracks the standings live; you pay the winners.</P>
        <H4>Referral links</H4>
        <P>Anyone can share a token link carrying their address. Trades that come through it are attributed to them for
          30 days, with the first link a trader followed taking credit.</P>
        <H4>Creator pages and leaderboard</H4>
        <P>Every creator gets a page listing their tokens and what they have earned. The leaderboard ranks tokens by
          trading volume and creators by fees earned.</P>
      </Section>

      <Section id="status" title="Where things stand">
        <ul style={{ marginTop: 12, paddingLeft: 20, color: C.ash, maxWidth: "68ch", fontSize: 15, lineHeight: 1.7 }}>
          {import.meta.env.VITE_NETWORK === "mainnet" ? (<li><B>Live on Kaspa mainnet.</B> Trades use real KAS and cannot be reversed. Testnet tokens do not carry over.</li>) : (<li><B>Live on Kaspa testnet-10.</B> Testnet tokens are for testing, carry no value, and do not carry over to mainnet.</li>)}
          <li><B>Standard KCC-20.</B> Every KForge token is the official KCC-20 reference contract, configured for up to six token inputs and outputs, as the standard allows.</li>
          {import.meta.env.VITE_NETWORK === "mainnet" ? (<li><B>Contract versions.</B> Every token is tied to the contract version it launched on, and the supported versions are listed in the docs.</li>) : (<li><B>Mainnet next.</B> It follows a final rehearsal of everything on testnet.</li>)}
        </ul>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 26 }}>
          <button onClick={onLaunch} style={btn(true)}>⚒ Forge a token</button>
          <button onClick={() => onNav("docs")} style={btn(false)}>Docs &amp; API</button>
        </div>
        <p style={{ fontSize: 12.5, color: C.ashDim, marginTop: 22 }}>Nothing here is investment advice.</p>
      </Section>
    </PageShell>
  );
}
