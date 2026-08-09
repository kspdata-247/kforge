import React from "react";

// Default for tokens with no uploaded image: a muted greenish-blue forge glyph
// (anvil + spark), on-brand for KForge without being the logo. Subtle per-token
// hue drift within the jade/teal range keeps them distinct but cohesive.
export default function DefaultToken({ size = 72, seed = "" }) {
  let n = 0;
  for (let i = 0; i < seed.length; i++) n = (n * 31 + seed.charCodeAt(i)) & 0xffff;
  const h = 155 + (n % 30); // 155..184 (teal->jade band)
  const face = `hsl(${h}, 22%, 16%)`;
  const faceDeep = `hsl(${h}, 26%, 11%)`;
  const metal = `hsl(${h}, 45%, 52%)`;
  const spark = `hsl(38, 90%, 62%)`; // forge-amber spark
  const gid = `dt${h}`;
  return (
    <svg width={size} height={size} viewBox="0 0 72 72" aria-label="token">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={face} />
          <stop offset="1" stopColor={faceDeep} />
        </linearGradient>
      </defs>
      <rect width="72" height="72" rx="16" fill={`url(#${gid})`} />
      <g fill="none" stroke={metal} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
        <path d="M22 34 H50 L46 40 H32 L34 48 H42" />
        <path d="M50 34 c4 0 6 2 6 4" />
        <path d="M30 48 H46" />
      </g>
      <g fill={spark}>
        <circle cx="36" cy="26" r="2.2" />
        <circle cx="42" cy="23" r="1.3" opacity="0.8" />
        <circle cx="30" cy="24" r="1.1" opacity="0.7" />
      </g>
    </svg>
  );
}
