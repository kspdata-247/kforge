import React from "react";
import { C } from "../ui";
import PageShell from "./PageShell.jsx";

const P = ({ children }) => <p style={{ color: C.ash, maxWidth: "72ch", marginTop: 10, fontSize: 15, lineHeight: 1.7 }}>{children}</p>;
const B = ({ children }) => <b style={{ color: C.bone, fontWeight: 600 }}>{children}</b>;
const UL = ({ children }) => <ul style={{ marginTop: 10, paddingLeft: 20, color: C.ash, maxWidth: "72ch", fontSize: 15, lineHeight: 1.7 }}>{children}</ul>;

const UPDATED = "27 October 2026";

function S({ n, title, children }) {
  return (
    <section style={{ borderTop: `1px solid ${C.line}`, padding: "26px 0 4px", marginTop: 24 }}>
      <h2 style={{ fontSize: 18, fontWeight: 800, color: C.bone, margin: 0, letterSpacing: "-0.02em" }}>
        <span style={{ color: C.jade, marginRight: 10 }}>{n}</span>{title}
      </h2>
      {children}
    </section>
  );
}

export default function PrivacyPage({ onNav }) {
  const go = (v) => (e) => { e.preventDefault(); onNav(v); };
  const A = ({ view, children }) => <a href={`#/${view}`} onClick={go(view)} style={{ color: C.jade, textDecoration: "none" }}>{children}</a>;
  return (
    <PageShell kicker="Legal" title="Privacy Policy" lede={`Last updated ${UPDATED}`}>
      <P>This policy explains what information KForge ("we", "us") handles when you use the KForge website, app and API,
        why, and what you can do about it. It forms part of our <A view="terms">Terms of Use</A>. The short version: we do
        not ask for your name, email or identity to use KForge, we never have your keys, and most of what KForge shows
        comes from the public Kaspa network.</P>

      <S n="1" title="Public blockchain data">
        <P>Everything you do on Kaspa is public and permanent: wallet addresses, amounts, tokens, trades and the time of
          each transaction can be seen by anyone, with or without KForge. KForge reads this data from the network and
          displays it, for example in token pages, holder lists, leaderboards, analytics and creator pages.</P>
        <P>We cannot change or delete anything recorded on the network, and neither can anyone else. Please keep this in
          mind before linking a wallet address to your identity anywhere.</P>
      </S>

      <S n="2" title="Information our systems handle">
        <UL>
          <li><B>Wallet addresses you give us.</B> To prepare a trade or a launch, the app sends your wallet address to our
            API, together with the details of the trade. We use them to build the transaction and to show you your
            holdings.</li>
          <li><B>Technical request data.</B> Like any web service, our servers receive your IP address and the details of
            each request. We use the IP address to apply rate limits and protect the service from abuse; the counters are
            held in memory for a few minutes and not stored. Operational logs, which may include wallet addresses and
            transaction ids, are kept to run and secure the service and are deleted on a rolling basis.</li>
          <li><B>What you choose to publish.</B> Token names, tickers, descriptions, links and images you upload when
            creating a token, and any display name or avatar you set for your wallet, are stored by us and shown publicly.
            Token details are also written to the Kaspa network when the token is created.</li>
          <li><B>Referrals and competitions.</B> If you arrive through a referral link, the referring address is recorded
            against your trades for the attribution period. Competition standings are calculated from public trading
            data.</li>
        </UL>
        <P>We do not ask for, and do not want, your name, email address, phone number or identity documents to use
          KForge. If you contact us by email, we use your message only to reply.</P>
      </S>

      <S n="3" title="Your browser">
        <P>The app stores a few small items in your browser's local storage so it works as you expect: which wallet you
          connected last, so it can reconnect, and a referral link you followed, so it can be credited. They stay on your
          device and you can clear them at any time in your browser settings. We do not use advertising or tracking
          cookies.</P>
      </S>

      <S n="4" title="Services we rely on">
        <P>Some parts of KForge are provided by others, who receive your IP address and request details when your browser
          or our servers contact them:</P>
        <UL>
          <li><B>Vercel</B> hosts the website and app.</li>
          <li><B>Google Fonts</B> serves the typefaces the app uses.</li>
          <li><B>CoinGecko</B> provides the KAS to US dollar rate shown in the app.</li>
          <li><B>Your wallet</B>, such as Kasware, is software you install and is governed by its own policy. KForge only
            asks it for your address and for signatures you approve.</li>
          <li><B>Block explorers</B> open when you follow a transaction or address link.</li>
        </UL>
        <P>We do not sell your information, and we do not share it with advertisers.</P>
      </S>

      <S n="5" title="Why we use it">
        <P>We handle the information above to provide KForge (building and submitting the transactions you ask for and
          showing your holdings), to keep it secure and available (rate limits, abuse prevention and fixing faults), and
          to meet legal obligations. Where the law requires a legal basis, these are the performance of our agreement
          with you and our legitimate interest in running a secure service.</P>
      </S>

      <S n="6" title="How long we keep it">
        <P>Rate-limit counters last minutes. Operational logs are deleted on a rolling basis. Token details, images and
          profiles stay published until you ask us to remove them or the token is removed from the interface. Information
          recorded on the Kaspa network is permanent and outside our control.</P>
      </S>

      <S n="7" title="Your choices and rights">
        <P>You can use KForge without giving us anything beyond the wallet addresses a transaction needs. Depending on
          where you live, you may have the right to ask what information we hold about you, to have it corrected or
          deleted, or to object to how we use it. We will remove images, profiles and other material we store off-chain
          on request. We cannot delete or alter anything recorded on the Kaspa network. To make a request, contact us at
          the address below; you may also complain to your local data protection authority.</P>
      </S>

      <S n="8" title="Security">
        <P>We protect the systems we run with reasonable technical measures. We never hold your private keys or recovery
          phrase, and will never ask for them: anyone who does is not us.</P>
      </S>

      <S n="9" title="Age">
        <P>KForge is for people aged 18 or over, as set out in the Terms of Use. We do not knowingly handle information
          about anyone younger.</P>
      </S>

      <S n="10" title="Changes">
        <P>We may update this policy. The date at the top shows the latest version, and material changes will also be
          announced on X.</P>
      </S>

      <S n="11" title="Contact">
        <P>Privacy questions and requests: <a href="mailto:info@kforge.xyz" style={{ color: C.jade, textDecoration: "none" }}>info@kforge.xyz</a>.</P>
      </S>
    </PageShell>
  );
}
