import React from "react";
import { C } from "../ui";
import { helpLink } from "../support";

/* A small Help button on every page: opens Telegram support with the page, wallet and last error filled in. */
export default function HelpButton({ wallet }) {
  return (
    <a href="https://t.me/kforge_support" target="_blank" rel="noopener noreferrer"
      onClick={(e) => { e.preventDefault(); window.open(helpLink({ wallet }), "_blank", "noopener"); }}
      title="Message KForge support on Telegram"
      style={{
        position: "fixed", right: 18, bottom: 18, zIndex: 900, padding: "9px 15px", borderRadius: 999,
        background: C.panel, border: `1px solid ${C.line}`, color: C.bone, fontSize: 13, fontWeight: 600,
        textDecoration: "none", boxShadow: "0 6px 18px rgba(0,0,0,0.35)",
      }}>
      Help
    </a>
  );
}
