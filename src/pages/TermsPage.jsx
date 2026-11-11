import React from "react";
import { C } from "../ui";
import PageShell from "./PageShell.jsx";

const P = ({ children }) => <p style={{ color: C.ash, maxWidth: "72ch", marginTop: 10, fontSize: 15, lineHeight: 1.7 }}>{children}</p>;
const B = ({ children }) => <b style={{ color: C.bone, fontWeight: 600 }}>{children}</b>;
const UL = ({ children }) => <ul style={{ marginTop: 10, paddingLeft: 20, color: C.ash, maxWidth: "72ch", fontSize: 15, lineHeight: 1.7 }}>{children}</ul>;

const UPDATED = "27 October 2026";

function S({ n, id, title, children }) {
  return (
    <section id={id} style={{ borderTop: `1px solid ${C.line}`, padding: "26px 0 4px", marginTop: 24 }}>
      <h2 style={{ fontSize: 18, fontWeight: 800, color: C.bone, margin: 0, letterSpacing: "-0.02em" }}>
        <span style={{ color: C.jade, marginRight: 10 }}>{n}</span>{title}
      </h2>
      {children}
    </section>
  );
}

const TITLES = ["Eligibility", "What KForge is", "Your wallet", "Creating tokens", "Trading", "Fees",
  "Promotional features", "Testnet", "What you must not do", "Content and intellectual property",
  "Our discretion over the interface", "Privacy and public data", "Disclaimers", "Limitation of liability", "Indemnity",
  "Changes", "Governing law and disputes", "Contact"];

export default function TermsPage({ onNav }) {
  const jump = (n) => (e) => { e.preventDefault(); document.getElementById(`t${n}`)?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const go = (v) => (e) => { e.preventDefault(); onNav(v); };
  const A = ({ view, children }) => <a href={`#/${view}`} onClick={go(view)} style={{ color: C.jade, textDecoration: "none" }}>{children}</a>;
  return (
    <PageShell kicker="Legal" title="Terms of Use" lede={`Last updated ${UPDATED}`}>
      <P>These terms are an agreement between you and KForge ("we", "us"). They apply when you use the KForge website at
        kforge.xyz, the KForge app or its API (together, "KForge"). If you do not
        agree with them, do not use KForge.</P>
      <div style={{ marginTop: 20, padding: "16px 18px", border: `1px solid ${C.amberDim}`, background: "rgba(58,42,18,.35)", borderRadius: 12 }}>
        <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: ".08em", color: C.amber }}>RISK WARNING</div>
        <p style={{ color: C.bone, fontSize: 14.5, lineHeight: 1.65, margin: "8px 0 0" }}>
          Tokens created on KForge are made by its users, not by us. Their prices can move sharply, and you can lose
          everything you put in. We do not review, endorse or vouch for any token or its creator. Nothing on KForge is
          financial, investment, legal or tax advice. Only use money you can afford to lose, and do your own research
          before you buy anything.</p>
      </div>
      <ol style={{ marginTop: 22, paddingLeft: 22, columns: "2 240px", color: C.ash, fontSize: 14, lineHeight: 1.9 }}>
        {TITLES.map((t, i) => <li key={t}><a href={`#t${i + 1}`} onClick={jump(i + 1)} style={{ color: C.ash, textDecoration: "none" }}>{t}</a></li>)}
      </ol>

      <S n="1" id="t1" title="Eligibility">
        <P>You may use KForge only if:</P>
        <UL>
          <li>you are at least 18 and have reached the age of majority where you live;</li>
          <li>you have the legal capacity to accept these terms, and if you act for a company or other organisation, you are authorised to bind it;</li>
          <li>using KForge is lawful where you are, and you are not located in, resident in, or acting for anyone in a country or region subject to comprehensive sanctions by the United Nations, the European Union, the United Kingdom or the United States, nor listed on any sanctions list maintained by them.</li>
        </UL>
        <P>We may refuse access to anyone we reasonably believe does not meet these conditions.</P>
      </S>

      <S n="2" id="t2" title="What KForge is">
        <P>KForge is software that lets you create tokens and trade them through scripts ("covenants") running on the
          Kaspa network. The covenants hold the funds involved in trading and enforce the price, fees and supply of each
          token. Our servers prepare transactions and follow the network, but for trading they <B>never take custody of
          your funds</B>: you either sign a transaction in your own wallet or send funds to a script that only allows the
          outcomes described in section 5.</P>
        <P>We are not a broker, exchange, custodian, adviser or fiduciary for you, and we do not act on your behalf. You
          decide every transaction yourself.</P>
      </S>

      <S n="3" id="t3" title="Your wallet">
        <P>You use KForge with a wallet you control, such as Kasware. We never have your private keys or recovery phrase
          and will never ask for them. You are solely responsible for your wallet's security, and for the loss of anything
          in it through lost keys, compromised devices, phishing or mistakes in addresses you enter. Transactions on Kaspa
          are final: we cannot reverse them.</P>
      </S>

      <S n="4" id="t4" title="Creating tokens">
        <UL>
          <li>Anyone eligible can create a token. You are responsible for its name, ticker, image, description and links, and for everything you say about it anywhere.</li>
          <li>Creating a token is free of KForge charges; your wallet pays the network fee for the transactions that create it.</li>
          <li>You must have the right to use any name, image or other material you attach to a token, and it must not be unlawful, infringing, deceptive, or designed to impersonate another person, project or brand.</li>
          <li>You must not make false or misleading claims about a token, its team, its plans, or its prospects, and must not present it as an investment in a business or a right to its profits.</li>
          <li>The wallet you name for creator rewards is written into the token's covenants when it is created and cannot be changed later, including by us. Creator rewards depend on trading actually taking place and on the network operating normally; we do not guarantee any amount.</li>
          <li>You are responsible for any taxes on your creator rewards.</li>
        </UL>
      </S>

      <S n="5" id="t5" title="Trading">
        <P>You trade on KForge by signing in your own wallet. KForge prepares the transaction for the trade you ask for, your wallet shows it to you, and you sign and submit it from your own wallet. Nothing happens unless you sign.</P>
        <P>A trade can become unavailable if the price or the state of a curve or pool changes before it is completed, and
          trades can fail for reasons outside our control, including network congestion or outages.</P>
        <P>Trades are subject to limits enforced by the covenants or our systems, including a minimum trade size on the
          bonding curve and a minimum amount of KAS that must remain in each pool.</P>
        <P>Prices, charts, balances and other figures shown by KForge are derived from network data and may be delayed or
          wrong. The covenants on Kaspa, not our display, determine the outcome of any trade.</P>
        <P>Completed transactions are final and cannot be undone by us.</P>
      </S>

      <S n="6" id="t6" title="Fees">
        <P>The fees for each token are written into its covenants when it is created and are shown in the app and
          at <A view="how">How KForge works</A>. At the date of these terms they are: <B>1% of every bonding-curve trade
          and every pool swap</B>, accrued in the token's covenants and paid out as <B>50% to the protocol, 40% to the
          token's creator and 10% to buybacks</B>, which buy the token from its pool and burn it. Of the protocol's 50%, a fifth (10% of every fee) is reserved by the treasury to buy back and burn $KFORGE once it exists. In addition, one step
          in every hundred bought on the bonding curve is burned. Network fees are paid by the wallet that makes each
          transaction. We may set different fees for tokens created in future, but cannot change the fees of a token that
          already exists.</P>
      </S>

      <S n="7" id="t7" title="Promotional features">
        <P><B>Competitions</B> are set up and funded entirely by token creators. KForge only displays the terms and tracks
          standings. The creator alone is responsible for awarding and paying any prize; we do not guarantee that any
          prize will be paid and are not a party to any competition.</P>
        <P><B>Referral links</B> record which link a trader arrived from. Recording a referral does not entitle anyone to a
          payment unless we announce a reward programme with its own terms.</P>
        <P><B>Leaderboards, analytics and creator pages</B> are informational, derived from network data, and may be
          delayed or incomplete. A ranking is not a recommendation.</P>
      </S>

      <S n="8" id="t8" title={import.meta.env.VITE_NETWORK === "mainnet" ? "Network" : "Testnet"}>
        <P>{import.meta.env.VITE_NETWORK === "mainnet" ? "KForge runs on Kaspa mainnet. Transactions use real KAS and tokens that can have real value. Blockchain transactions are final and cannot be reversed by us or anyone else. Earlier testnet tokens and testnet KAS have no value and do not exist on mainnet. Token contracts are fixed once launched, so a later protocol version can leave tokens from an earlier version untradeable on KForge. We will publish which contract versions the app supports." : `KForge currently runs on Kaspa testnet-10. Testnet tokens and testnet KAS have no value. We may reset testnet at
          any time, which can make existing testnet tokens untradeable or remove them from the app, and they will not carry
          over to mainnet.`}</P>
      </S>

      <S n="9" id="t9" title="What you must not do">
        <P>You must not use KForge to:</P>
        <UL>
          <li>manipulate prices, including wash trading, spoofing, or coordinated pump-and-dump schemes;</li>
          <li>defraud or mislead anyone, including by impersonating another person, project or brand, or by fake endorsements;</li>
          <li>raise money for a business, or offer anything that is a security or regulated investment in any jurisdiction;</li>
          <li>launder money, finance terrorism, or evade sanctions, including by using VPNs or other tools to hide your location;</li>
          <li>publish unlawful, infringing, abusive, sexually explicit or hateful material;</li>
          <li>attack, overload, probe or exploit KForge or its covenants, or interfere with other users, except through responsible disclosure of a vulnerability to us;</li>
          <li>scrape or automate access in a way that burdens our systems, or get around rate limits or other controls.</li>
        </UL>
      </S>

      <S n="10" id="t10" title="Content and intellectual property">
        <P>You keep ownership of material you upload, and give us a worldwide, royalty-free licence to store, display and
          distribute it as needed to run KForge. The KForge name, logo, site and software are ours; these terms give you
          permission to use them only to use KForge.</P>
      </S>

      <S n="11" id="t11" title="Our discretion over the interface">
        <P>We can change, suspend or discontinue any part of the KForge site or app, hide tokens or content from it, and
          restrict anyone's access to it, at any time and without giving reasons. Because tokens and pools are covenants on
          Kaspa, hiding a token from our interface does not change it on the network, and we cannot freeze, alter or seize it.</P>
      </S>

      <S n="12" id="t12" title="Privacy and public data">
        <P>Everything you do on Kaspa is public: wallet addresses, amounts and transactions can be seen by anyone,
          permanently. KForge displays such data. How we handle the limited data our own systems keep is described in
          the <A view="privacy">Privacy Policy</A>.</P>
      </S>

      <S n="13" id="t13" title="Disclaimers">
        <P>KForge is provided "as is" and "as available", without warranties of any kind, express or implied, including of
          merchantability, fitness for a particular purpose, accuracy, or uninterrupted and error-free operation. Software,
          including the covenants, may contain flaws, and testing cannot rule them out. Kaspa, wallets, price feeds and other
          services KForge relies on are run by others, and we are not responsible for them.</P>
      </S>

      <S n="14" id="t14" title="Limitation of liability">
        <P>To the fullest extent the law allows, we are not liable for any indirect, incidental, special or consequential
          loss, or for lost profits, revenue, data or opportunity, arising from your use of KForge. We are not liable for
          losses caused by tokens or their creators, other users, market movements, network failures, or your own wallet or
          devices. Our total liability to you for any claim is limited to the fees you paid to the protocol in connection
          with the transaction giving rise to it. Nothing in these terms limits liability that cannot be limited by law.</P>
      </S>

      <S n="15" id="t15" title="Indemnity">
        <P>You agree to compensate us for claims, losses and reasonable costs, including legal fees, arising from your breach
          of these terms, your breach of any law or anyone's rights, or tokens and content you create.</P>
      </S>

      <S n="16" id="t16" title="Changes">
        <P>We may update these terms. The date at the top shows the latest version, and material changes will also be
          announced on X. Continuing to use KForge after an update means you accept it.</P>
      </S>

      <S n="17" id="t17" title="Governing law and disputes">
        <P>These terms are governed by the laws of the Republic of Seychelles. Before starting any formal claim, you agree to
          contact us and try to resolve the matter informally for at least 30 days. Disputes that are not resolved will be
          decided by the courts of the Republic of Seychelles, unless the law where you live gives you a right to bring a
          claim elsewhere.</P>
      </S>

      <S n="18" id="t18" title="Contact">
        <P>Questions and notices: <a href="mailto:info@kforge.xyz" style={{ color: C.jade, textDecoration: "none" }}>info@kforge.xyz</a>,
          or <a href="https://x.com/KForge_xyz" target="_blank" rel="noreferrer" style={{ color: C.jade, textDecoration: "none" }}>@KForge_xyz on X</a>.
          Official announcements are made only through that account and kforge.xyz.</P>
      </S>
    </PageShell>
  );
}
