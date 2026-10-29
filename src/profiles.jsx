import React, { useEffect, useState, useMemo } from "react";
import { C, MONO, EXPLORER_ADDR } from "./ui";

const API = import.meta.env.VITE_API_BASE || (import.meta.env.VITE_NETWORK === "mainnet" ? "https://api.kforge.xyz" : "https://api-test.kforge.xyz");

/**
 * Resolve handles and avatars for a set of wallets in one request.
 *
 * Every list that shows addresses needs this, so it lives in one place rather than five.
 * Wallets without a profile simply do not appear in the result and fall back to their
 * address.
 */
export function useProfiles(wallets) {
  const [map, setMap] = useState({});

  // a stable key, so the effect does not refire when an equal array is rebuilt
  const key = useMemo(
    () => Array.from(new Set((wallets || []).filter(Boolean))).sort().join(","),
    [wallets]
  );

  useEffect(() => {
    if (!key) return;
    let dead = false;
    fetch(`${API}/v6/profiles?wallets=${encodeURIComponent(key)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!dead && d) setMap((prev) => ({ ...prev, ...d })); })
      .catch(() => {});
    return () => { dead = true; };
  }, [key]);

  return map;
}

const short = (w) => `${w.slice(0, 10)}…${w.slice(-5)}`;

/**
 * A wallet, shown as its handle when it has one.
 *
 * The address is ALWAYS rendered alongside, never replaced. A handle is a convenience;
 * the address is the identity, and a familiar name sitting on an unfamiliar address
 * should be visibly odd rather than something you have to click to discover.
 */
export function WalletLabel({ wallet, profiles = {}, you = false, size = 12.5,
                             avatar = true, link = true }) {
  const p = profiles[wallet];
  // `link = false` where the row itself is already clickable: an anchor inside a button
  // would hijack the click and send people somewhere they did not mean to go.
  const Tag = link ? "a" : "span";
  const linkProps = link
    ? { href: EXPLORER_ADDR + wallet, target: "_blank", rel: "noreferrer" }
    : {};
  return (
    <Tag {...linkProps} title={wallet}
      style={{ display: "inline-flex", alignItems: "center", gap: 7,
        textDecoration: "none", minWidth: 0 }}>
      {avatar && p?.avatar && (
        <img src={`${API}/img/${p.avatar}`} alt="" width={18} height={18}
          style={{ borderRadius: 5, objectFit: "cover", flexShrink: 0 }} />
      )}
      <span style={{ minWidth: 0 }}>
        {p?.handle && (
          <span style={{ fontSize: size, color: C.bone, fontWeight: 600 }}>@{p.handle} </span>
        )}
        <span style={{ fontSize: p?.handle ? size - 1.5 : size, fontFamily: MONO,
          color: p?.handle ? C.ashDim : C.bone }}>{short(wallet)}</span>
        {you && <span style={{ fontSize: size, color: C.jade }}> (you)</span>}
      </span>
    </Tag>
  );
}
