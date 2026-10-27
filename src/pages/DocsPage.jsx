import React from "react";
import { C, MONO } from "../ui";
import PageShell from "./PageShell.jsx";

const API = import.meta.env.VITE_API_BASE || "https://api-test.kforge.xyz";

const P = ({ children }) => <p style={{ color: C.ash, maxWidth: "72ch", marginTop: 12, fontSize: 15, lineHeight: 1.7 }}>{children}</p>;
const B = ({ children }) => <b style={{ color: C.bone, fontWeight: 600 }}>{children}</b>;
const K = ({ children }) => <code style={{ fontFamily: MONO, fontSize: "0.88em", color: C.jadeLight, background: C.panel2, padding: "1px 6px", borderRadius: 5 }}>{children}</code>;
const H3 = ({ children }) => <h3 style={{ fontSize: 16, fontWeight: 700, color: C.bone, margin: "28px 0 4px", letterSpacing: "-0.02em" }}>{children}</h3>;

function Code({ children }) {
  return (
    <pre style={{ marginTop: 14, padding: "14px 16px", background: C.panel2, border: `1px solid ${C.line}`, borderRadius: 10,
      overflowX: "auto", fontFamily: MONO, fontSize: 12.5, lineHeight: 1.6, color: C.bone }}>{children}</pre>
  );
}

function Ep({ method, path, children }) {
  return (
    <div style={{ marginTop: 18, borderLeft: `2px solid ${method === "GET" ? C.jade : C.amber}`, paddingLeft: 14 }}>
      <div style={{ fontFamily: MONO, fontSize: 13.5, color: C.bone }}>
        <span style={{ color: method === "GET" ? C.jade : C.amber, fontWeight: 700, marginRight: 10 }}>{method}</span>{path}
      </div>
      <div style={{ color: C.ash, fontSize: 14.5, lineHeight: 1.65, marginTop: 4, maxWidth: "72ch" }}>{children}</div>
    </div>
  );
}

function Section({ id, title, children }) {
  return (
    <section id={id} style={{ borderTop: `1px solid ${C.line}`, padding: "36px 0 8px", marginTop: 32 }}>
      <h2 style={{ fontSize: "clamp(1.25rem,2.8vw,1.65rem)", fontWeight: 800, letterSpacing: "-0.04em", color: C.bone, margin: 0 }}>{title}</h2>
      {children}
    </section>
  );
}

const TOC = [
  ["basics", "Basics"], ["read", "Reading data"], ["trading", "Trading"], ["deposit", "Deposit flow"],
  ["launch", "Launching"], ["example", "Wallet example"], ["indexing", "Indexing and aggregators"], ["contracts", "Contracts"],
];

const KASWARE = [
  "const API = '" + API + "';",
  "const post = (path, body) => fetch(API + path, { method: 'POST',",
  "  headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());",
  "",
  "// 1. prepare: the server builds the transaction against the curve's current state",
  "const [me] = await window.kasware.requestAccounts();",
  "const p = await post('/v6/buy/direct/prepare', { token: TOKEN_ID, qty: 3, buyer: me });",
  "",
  "// 2. sign: the wallet shows the transaction and signs only the input you own",
  "const signed = await window.kasware.signPskt({ txJsonString: p.txJson,",
  "  options: { signInputs: [{ index: p.inputIndex, sighashType: 1 }] } });",
  "",
  "// 3. submit: the server checks your signature against your key, then broadcasts",
  "const r = await post('/v6/buy/direct/submit', { sighash: p.sighash, signedTxJson: signed });",
  "console.log(r.txid);",
].join("\n");

const KASPIRE = [
  "const API = '" + API + "';",
  "const post = (path, body) => fetch(API + path, { method: 'POST',",
  "  headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());",
  "const kaspire = window.kaspire;",
  "",
  "// 1. prepare: exactly as with Kasware",
  "const [me] = await kaspire.request({ method: 'getAccounts' });",
  "const p = await post('/v6/buy/direct/prepare', { token: TOKEN_ID, qty: 3, buyer: me });",
  "",
  "// 2. sign: Kaspire takes the same transaction and options through request()",
  "const signed = await kaspire.request({ method: 'signPskt', params: { txJsonString: p.txJson,",
  "  options: { signInputs: [{ index: p.inputIndex, sighashType: 1 }] } } });",
  "",
  "// 3. submit: the wallet's signed transaction goes back as returned",
  "const r = await post('/v6/buy/direct/submit', { sighash: p.sighash,",
  "  signedTxJson: typeof signed === 'string' ? signed : JSON.stringify(signed) });",
  "console.log(r.txid);",
].join("\n");

export default function DocsPage() {
  const jump = (id) => (e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  return (
    <PageShell kicker="Docs & API" title="Build on KForge"
      lede="Every token, trade, pool and holding on KForge is readable over HTTP, and every trade can be prepared, signed in the user's own wallet and submitted through the same API. No key, no signup.">
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {TOC.map(([id, t]) => (
          <a key={id} href={`#${id}`} onClick={jump(id)} style={{ fontSize: 13, color: C.ash, textDecoration: "none",
            border: `1px solid ${C.line}`, borderRadius: 20, padding: "5px 12px" }}>{t}</a>
        ))}
      </div>
      <Code>{"BASE  " + API}</Code>

      <Section id="basics" title="Basics">
        <P><B>Amounts.</B> KAS figures are integers in sompi (100,000,000 to the KAS). Token amounts are raw units; every
          token has a supply of 1,000,000,000. The curve trades in <B>steps</B> of 1,000,000 tokens: a <K>sold</K> of 15
          means 15 million tokens have left the curve, and <K>qty</K> on curve endpoints counts steps.</P>
        <P><B>Identifiers.</B> A token is identified by its curve's 64-character covenant id (<K>rungCovId</K>).
          Endpoints that take a token also accept its KCC-20 token id (<K>tokenCovId</K>) or, after graduation, its
          pool id.</P>
        <P><B>Addresses.</B> Wallet parameters are Kaspa addresses. Trading needs a schnorr address (<K>kaspa:q…</K>,
          or <K>kaspatest:q…</K> on testnet), because tokens are held on the owner's own key.</P>
        <P><B>Rate limits.</B> Per IP, per minute: reads 300, trade endpoints (quote, prepare, submit, execute,
          reclaim) 60, uploads 10, launches 3. Over the limit returns <K>429</K>. Poll the list endpoints rather than
          per-wallet ones, and cache what you get.</P>
        <P><B>Errors.</B> <K>400</K> means the request is wrong and the body says why. <K>409</K> means the request
          was fine but the chain moved or is not ready yet (a deposit not seen, a curve or pool that moved since you
          prepared); prepare again or retry.</P>
      </Section>

      <Section id="read" title="Reading data">
        <Ep method="GET" path="/v6/tokens">Every token, newest first: name, ticker, image, <K>phase</K> (<K>curve</K> or
          <K>pool</K>), <K>sold</K> and <K>curveSupply</K> in steps, <K>progress</K>, <K>nextLotPrice</K> and
          <K>pricePerLot</K> in sompi per million tokens, <K>marketCap</K>, the fees owed, and once graduated a
          <K>pool</K> object with <K>kasReserve</K>, <K>tokenReserve</K>, <K>feesOwed</K> and <K>vaultOwed</K>.</Ep>
        <Ep method="GET" path="/v6/tokens/:id">One token, same shape.</Ep>
        <Ep method="GET" path="/v6/tokens/:id/events">Newest first, from both the curve and the pool: <K>Launch</K>,
          <K>CurveBuy</K> / <K>CurveSell</K> (steps and KAS), <K>CurveClaim</K>, <K>Graduated</K>, <K>PoolBuy</K> /
          <K>PoolSell</K>, <K>PoolClaim</K>, <K>PoolBuyback</K> (tokens burned). Each carries its <K>txid</K> and block.</Ep>
        <Ep method="GET" path="/v6/tokens/:id/holders">Balances by owner, largest first, each labelled <K>wallet</K>,
          <K>curve</K>, <K>pool</K> or <K>burn</K>, with the wallet's address and share of supply.</Ep>
        <Ep method="GET" path="/v6/holdings/:wallet">Every KForge token the wallet holds, with the total and each UTXO.
          A KCC-20 balance lives in UTXOs whose address depends on the amount, so wallets cannot list them the way they
          would an account balance; this is assembled from the chain.</Ep>
        <Ep method="GET" path="/v6/status">The indexer's position on the chain, seconds since its last save, and how
          many curves, pools and events it tracks. Use it to tell whether the data is current.</Ep>
        <Ep method="GET" path="/rate">KAS/USD, refreshed every five minutes; <K>0</K> when unavailable, never a guess.</Ep>
        <Ep method="GET" path="/img/:name">A token image by the filename in the token's <K>image</K> field.</Ep>
      </Section>

      <Section id="trading" title="Trading">
        <P>Trades follow one pattern: <B>prepare</B>, <B>sign</B>, <B>submit</B>. The server builds the transaction against
          the current on-chain state and returns the hash to sign (<K>sighash</K>) and the transaction as wallet-ready
          JSON (<K>txJson</K>). The user's wallet signs the input it owns with SIGHASH_ALL, which covers every output.
          On submit the server verifies the signature against the user's key over exactly that transaction, then
          broadcasts it. A prepared trade is held for ten minutes; if the curve or pool moves first, the network
          refuses it and you prepare again.</P>
        <P>Submit endpoints accept either <K>signature</K> (64 bytes, or 65 with the sighash type, hex) or
          <K>signedTxJson</K> (what the wallet returned; the signature is read from the signed input).</P>
        <H3>On the curve</H3>
        <Ep method="POST" path="/v6/buy/direct/prepare">{"{ token, qty, buyer, merge? }"}. Buy <K>qty</K> steps, funded
          by one of the buyer's own UTXOs. The tokens merge into the buyer's largest holding unless <K>merge</K> is
          <K>false</K>. Returns <K>cost</K>, <K>tokens</K>, <K>mergedInto</K>, <K>inputIndex</K>, <K>sighash</K>,
          <K>txJson</K>. One step in every hundred is burned.</Ep>
        <Ep method="POST" path="/v6/buy/direct/submit">{"{ sighash, signature | signedTxJson }"}. Returns <K>txid</K> and
          the curve's new <K>sold</K>.</Ep>
        <Ep method="POST" path="/v6/sell/prepare">{"{ token, qty, seller }"}. Sell <K>qty</K> steps back to the curve
          from the seller's smallest holding that covers them. Returns <K>payout</K> (to the seller's address),
          <K>leftover</K>, <K>sighash</K>, <K>txJson</K>; the seller signs input 1.</Ep>
        <Ep method="POST" path="/v6/sell/submit">{"{ sighash, signature | signedTxJson }"}.</Ep>
        <H3>In the pool</H3>
        <Ep method="POST" path="/v6/swap/buy/prepare">{"{ token, kas, buyer, merge? }"}. Put <K>kas</K> sompi into the
          pool for tokens (plus the 1% fee). Returns <K>tokens</K>, <K>fee</K>, <K>sighash</K>, <K>txJson</K>.</Ep>
        <Ep method="POST" path="/v6/swap/sell/prepare">{"{ token, tokens, seller }"}. Sell <K>tokens</K> raw units into
          the pool. Returns <K>payout</K>, <K>sighash</K>, <K>txJson</K>.</Ep>
        <Ep method="POST" path="/v6/swap/submit">{"{ sighash, signature | signedTxJson }"} for either side. Returns the
          pool's new reserves.</Ep>
        <H3>Merging holdings</H3>
        <Ep method="POST" path="/v6/consolidate/prepare">{"{ token, owner }"}. Merge up to six of a wallet's UTXOs of a
          token into one, so a single sell or swap can use the whole balance. Returns <K>id</K>, one <K>sighashes</K>
          entry per input and <K>txJson</K>; the owner signs every input.</Ep>
        <Ep method="POST" path="/v6/consolidate/submit">{"{ id, signatures[] | signedTxJson }"}.</Ep>
      </Section>

      <Section id="deposit" title="Deposit flow">
        <P>For wallets that can send KAS but not sign transactions, a curve buy can be funded by an ordinary transfer to a
          one-time deposit address. The address is a script that can only do two things: complete exactly this buy,
          with the tokens and all unused KAS going to the buyer, or, after the deadline, return the deposit to the
          buyer.</P>
        <Ep method="POST" path="/v6/buy/quote">{"{ token, qty, buyer }"}. Returns <K>depositAddress</K>,
          <K>depositAmount</K> (the cost plus a 5% price buffer and network costs; the excess comes back) and
          <K>reclaimDeadline</K> (one hour, unix ms).</Ep>
        <Ep method="POST" path="/v6/buy/execute">{"{ token, qty, buyer, reclaimDeadline }"}. Spend the funded deposit into
          the buy. Returns <K>409</K> until the deposit is visible; retry.</Ep>
        <Ep method="POST" path="/v6/buy/reclaim">{"{ token, qty, buyer, reclaimDeadline }"}. After the deadline, return an
          unexecuted deposit to the buyer. Anyone may call it; the script only ever pays the buyer.</Ep>
      </Section>

      <Section id="launch" title="Launching">
        <Ep method="POST" path="/v6/launch">{"{ name, ticker, desc?, image?, x?, web?, creatorWallet }"}. Creates the token
          and its curve in two transactions. <K>creatorWallet</K> receives the creator's 40% of fees and is fixed
          forever. Returns <K>rungCovId</K> and <K>tokenCovId</K>; the token appears in <K>/v6/tokens</K> once the
          curve's genesis is accepted. Launching is free; before mainnet this becomes a prepare / sign / submit call in
          which the creator's wallet pays the network fee.</Ep>
        <Ep method="POST" path="/upload/avatar">Multipart field <K>file</K>: PNG, JPEG, GIF or WebP up to 5 MB. Returns
          the filename to pass as <K>image</K>.</Ep>
      </Section>

      <Section id="example" title="Wallet example">
        <P>KForge works with Kasware and Kaspire. Both sign the same prepared transaction; only the call differs. A complete curve buy, in a browser where the wallet is connected:</P>
        <P><strong>With Kasware</strong></P>
        <Code>{KASWARE}</Code>
        <P><strong>With Kaspire</strong></P>
        <Code>{KASPIRE}</Code>
        <P>For any wallet: the API sends the transaction with every signature slot empty, so pass it to the wallet as given. Sign only the input or inputs listed in the prepare response, with SIGHASH_ALL, and send the wallet's signed transaction back as returned (stringified if the wallet hands you an object). The server rebuilds the transaction itself and checks every signature against the user's key before broadcasting, so nothing in the returned copy other than the signatures is trusted.</P>
        <P>Sells, pool swaps and merges work the same way with their own prepare and submit endpoints. Lock the button
          while a signature is pending: wallets refuse a second request until the first is resolved.</P>
      </Section>

      <Section id="indexing" title="Indexing and aggregators">
        <P><B>Positions are relative.</B> Every KForge covenant finds its outputs from its own input, never from fixed
          positions, so several curves and pools can be traded in one transaction. Each trade's outputs sit together
          starting at the covenant's successor; a deposit's change sits right after them.</P>
        <P><B>Everything is on chain.</B> The KForge indexer follows the virtual chain
          (<K>get_virtual_chain_from_block_v2</K>) and reads each new state from the arguments of the transaction that
          spends a curve or pool, accepting it only if the covenant compiled with that state hashes to the actual output.
          Anyone can do the same and arrive at the same state without trusting this API.</P>
        <P><B>Launch descriptor.</B> A curve's genesis transaction carries a payload of <K>KFORGE6</K> followed by JSON:
          name, ticker, description, image, links, <K>base</K>, <K>slope</K>, <K>curveSupply</K>, <K>creator</K> and
          <K>token</K>. A launch is genuine only if the curve compiled from those parameters is the genesis output and
          the next output holds the whole supply of that token, owned by the curve.</P>
        <P><B>Holdings.</B> KCC-20 transfers declare each new output's owner and amount in the leader input's
          arguments; checking each against its output's hash gives every balance exactly.</P>
      </Section>

      <Section id="contracts" title="Contracts">
        <P><B>Token.</B> Every KForge token is the official KCC-20 reference contract (argent-lang/kcc20-reference),
          unmodified, built with up to six covenant inputs and outputs. Holdings use owner scheme <K>0x00</K>
          (the holder's own schnorr key) with amount-threshold borrowing, so repeat buys merge without a signature.</P>
        <Ep method="GET" path="/kcc20/artifact">The compiled token artifact.</Ep>
        <Ep method="GET" path="/kcc20/config">Its KCC-20 configuration: entrypoints, owner schemes and bounds.</Ep>
        <P><B>Curve</B> state is <K>sold</K>, <K>feesOwed</K>, <K>vaultOwed</K>; entries <K>transfer</K> (buy),
          <K>sell</K>, <K>claim</K>, <K>graduate</K>. <B>Pool</B> state is <K>kasReserve</K>, <K>tokenReserve</K>,
          <K>tokenCovId</K>, <K>feesOwed</K>, <K>vaultOwed</K>; entries <K>swap</K>, <K>claim</K>, <K>buyback</K>.
          Both bake only template hashes; the token and pool templates are supplied as arguments and checked against
          them.</P>
        <div style={{ marginTop: 18, border: `1px solid ${C.line}`, borderRadius: 12, overflow: "hidden" }}>
          {[["Supply", "1,000,000,000 tokens in 1,000 steps"], ["On the curve", "650 steps"], ["To the pool at graduation", "350 steps"],
            ["Fee", "1% of every curve trade and pool swap"], ["Fee split", "50% protocol · 40% creator · 10% buyback"],
            ["Burn on curve buys", "1 step per 100 bought"], ["Claim threshold", "10 KAS owed"], ["Buyback threshold", "100 KAS in the vault"],
            ["Pool floor", "1,000 KAS"]].map(([k, v], i) => (
            <div key={k} style={{ display: "grid", gridTemplateColumns: "1fr 1.6fr", gap: 12, padding: "11px 16px",
              borderTop: i ? `1px solid ${C.line}` : "none", fontSize: 14 }}>
              <span style={{ color: C.ash }}>{k}</span><span style={{ color: C.bone, fontFamily: MONO, fontSize: 13 }}>{v}</span>
            </div>
          ))}
        </div>
        <p style={{ fontSize: 12.5, color: C.ashDim, marginTop: 22 }}>
          Testnet endpoints match what mainnet will use. Testnet tokens carry no value and do not carry over.
        </p>
      </Section>
    </PageShell>
  );
}
