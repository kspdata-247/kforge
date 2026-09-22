import { C, MONO } from "../ui";

// Allocation of the fixed 100M supply. Shares only: prices and dates are announced
// separately, so nothing here goes stale when they are set.
const ALLOCATION = [
  { name: "Public sale", pct: 20, terms: "Liquid at launch" },
  { name: "Graduation liquidity", pct: 15, terms: "Released as launches use it, not on a clock" },
  { name: "Ecosystem and partnerships", pct: 13, terms: "Agents, integrations and partners, spent against named projects" },
  { name: "Reserve", pct: 13, terms: "Multi-year, with a published unlock schedule" },
  { name: "Presale", pct: 10, terms: "10% at launch, the rest vesting over 12 months" },
  { name: "Team", pct: 10, terms: "Vesting over 2 years" },
  { name: "Exchange listings", pct: 9, terms: "Market making and listing costs" },
  { name: "Protocol liquidity", pct: 8, terms: "Paired and locked" },
  { name: "Marketing", pct: 2, terms: "Kept small; most marketing is paid from revenue" },
];

const UTILITY = [
  {
    title: "Revenue share, paid in KAS",
    body: "KForge earns 1% on every bonding-curve trade and half of every pool swap fee. That revenue exists with or without a token. A share of it goes to KFORGE stakers, paid in KAS, so the supply never grows to fund rewards.",
  },
  {
    title: "Buybacks and burns",
    body: "Part of the same revenue buys KFORGE on the market, and some of it is burned. This is the same money routed differently, not a second source of value, and we report it that way.",
  },
  {
    title: "Deeper graduation pools",
    body: "When a token graduates from its curve, its pool starts thin. Protocol revenue can seed deeper pools for launches backed by staked KFORGE, so those tokens trade with real depth from their first swap.",
  },
  {
    title: "An ecosystem to build on",
    body: "A dedicated allocation funds what comes next on KForge: agents, integrations and partner projects.",
  },
];

const STEPS = [
  { title: "Presale", body: "Contributions are recorded against your connected wallet. Your allocation is fixed when you contribute." },
  { title: "Mint on KCC20", body: "KFORGE is issued once the KCC20 token standard is final on Kaspa mainnet. Presale allocations are delivered to the wallets that contributed." },
  { title: "Public sale", body: "Open to everyone after the mint, and fully liquid." },
  { title: "Into kforge.xyz", body: "Staking, pools and rewards move into the launchpad itself." },
];

const CSS = `
.tf { max-width: 960px; margin: 0 auto; padding: 56px 24px 96px; color: ${C.bone}; }
.tf h1 { font-size: clamp(44px, 8vw, 88px); line-height: 0.95; letter-spacing: -0.03em; margin: 0; font-weight: 700; }
.tf-lead { font-size: 20px; line-height: 1.5; color: ${C.ash}; max-width: 34em; margin: 20px 0 0; }
.tf h2 { font-size: 28px; letter-spacing: -0.01em; margin: 0 0 8px; font-weight: 650; }
.tf-sub { color: ${C.ash}; line-height: 1.55; margin: 0 0 32px; max-width: 38em; }
.tf section { margin-top: 96px; }
.tf-util { display: grid; grid-template-columns: 1fr 1fr; gap: 40px 48px; }
.tf-util h3 { font-size: 18px; margin: 0 0 8px; font-weight: 600; border-top: 2px solid ${C.jade}; padding-top: 14px; }
.tf-util p { margin: 0; color: ${C.ash}; line-height: 1.6; }
.tf-supply { font-family: ${MONO}; font-size: clamp(36px, 6vw, 56px); color: ${C.jade}; margin: 0; letter-spacing: -0.02em; }
.tf-supply-note { color: ${C.ash}; margin: 6px 0 36px; }
.tf-rung { display: grid; grid-template-columns: 220px 1fr 56px; align-items: center; gap: 16px; padding: 12px 0; border-top: 1px solid ${C.line}; }
.tf-rung:last-child { border-bottom: 1px solid ${C.line}; }
.tf-rung-name { font-weight: 600; }
.tf-rung-terms { color: ${C.ash}; font-size: 13px; margin-top: 3px; line-height: 1.4; }
.tf-bar { height: 10px; background: ${C.panel2}; border-radius: 5px; overflow: hidden; }
.tf-bar > span { display: block; height: 100%; border-radius: 5px; background: ${C.jade}; transform-origin: left; animation: tf-fill 900ms cubic-bezier(.2,.7,.2,1) both; }
.tf-rung.sold .tf-bar > span { background: ${C.amber}; }
.tf-pct { font-family: ${MONO}; text-align: right; color: ${C.bone}; }
@keyframes tf-fill { from { transform: scaleX(0); } to { transform: scaleX(1); } }
.tf-legend { display: flex; gap: 24px; margin-top: 16px; color: ${C.ash}; font-size: 13px; }
.tf-legend i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 8px; vertical-align: -1px; }
.tf-steps { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 32px; counter-reset: s; }
.tf-steps li { counter-increment: s; }
.tf-steps li::before { content: counter(s); display: block; font-family: ${MONO}; color: ${C.amber}; font-size: 14px; margin-bottom: 10px; }
.tf-steps h3 { font-size: 17px; margin: 0 0 6px; font-weight: 600; }
.tf-steps p { margin: 0; color: ${C.ash}; line-height: 1.55; font-size: 14px; }
.tf-note { margin-top: 72px; padding: 20px 24px; background: ${C.panel}; border: 1px solid ${C.line}; border-radius: 12px; color: ${C.ash}; line-height: 1.55; }
.tf-cta { margin-top: 28px; background: ${C.jade}; color: ${C.base}; border: 0; border-radius: 10px; padding: 14px 22px; font-weight: 700; font-size: 15px; cursor: pointer; }
.tf-cta:focus-visible { outline: 2px solid ${C.amber}; outline-offset: 3px; }
@media (max-width: 760px) {
  .tf-util { grid-template-columns: 1fr; }
  .tf-steps { grid-template-columns: 1fr 1fr; }
  .tf-rung { grid-template-columns: 1fr 48px; }
  .tf-bar { grid-column: 1 / -1; grid-row: 2; }
}
@media (prefers-reduced-motion: reduce) { .tf-bar > span { animation: none; } }
`;

export default function TokenInfo({ onExplore }) {
  const max = Math.max(...ALLOCATION.map((a) => a.pct));
  return (
    <div className="tf">
      <style>{CSS}</style>

      <h1>KFORGE</h1>
      <p className="tf-lead">
        The token behind KForge. It shares in the fees the launchpad already earns,
        and puts them to work deepening the pools that new tokens graduate into.
      </p>

      <section>
        <h2>What KFORGE does</h2>
        <p className="tf-sub">Every use is funded by protocol revenue, not by printing more tokens.</p>
        <div className="tf-util">
          {UTILITY.map((u) => (
            <div key={u.title}>
              <h3>{u.title}</h3>
              <p>{u.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2>Tokenomics</h2>
        <p className="tf-supply">100,000,000</p>
        <p className="tf-supply-note">Fixed supply. No mint function, no new issuance.</p>
        <div>
          {ALLOCATION.map((a, i) => (
            <div key={a.name} className={"tf-rung" + (a.name.endsWith("sale") ? " sold" : "")}>
              <div>
                <div className="tf-rung-name">{a.name}</div>
                <div className="tf-rung-terms">{a.terms}</div>
              </div>
              <div className="tf-bar" aria-hidden="true">
                <span style={{ width: `${(a.pct / max) * 100}%`, animationDelay: `${i * 60}ms` }} />
              </div>
              <div className="tf-pct">{a.pct}%</div>
            </div>
          ))}
        </div>
        <div className="tf-legend">
          <span><i style={{ background: C.amber }} />Sold to the public</span>
          <span><i style={{ background: C.jade }} />Held for the protocol</span>
        </div>
      </section>

      <section>
        <h2>How it launches</h2>
        <p className="tf-sub">In this order. Dates are announced as each step is ready.</p>
        <ol className="tf-steps">
          {STEPS.map((s) => (
            <li key={s.title}>
              <h3>{s.title}</h3>
              <p>{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <div className="tf-note">
        Prices, presale dates and allocation limits are not set yet. They will be announced
        here and on our channels before anything opens. KFORGE is never sold through a
        bonding curve on the launchpad.
        <div>
          {onExplore && <button className="tf-cta" onClick={onExplore}>Explore tokens on KForge</button>}
        </div>
      </div>
    </div>
  );
}
