import React from "react";
// Neutral placeholder for tokens with no uploaded image. Deliberately NOT the KForge mark —
// a soft, muted disc so it reads as "no image set" without borrowing brand identity.
export default function DefaultToken({ size = 72, seed = "" }) {
  // subtle hue variation per token so they're not identical, but all muted/neutral
  let h = 160;
  for (let i = 0; i < seed.length; i++) h = (h + seed.charCodeAt(i) * 7) % 360;
  const g1 = `hsl(${h}, 12%, 26%)`, g2 = `hsl(${h}, 14%, 16%)`;
  const ring = `hsl(${h}, 16%, 34%)`;
  const gid = `dt_${Math.abs(h)}`;
  return (
    <svg width={size} height={size} viewBox="0 0 72 72" aria-label="token">
      <defs>
        <radialGradient id={gid} cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor={g1} /><stop offset="1" stopColor={g2} />
        </radialGradient>
      </defs>
      <rect width="72" height="72" rx="16" fill={g2} />
      <circle cx="36" cy="36" r="19" fill={`url(#${gid})`} stroke={ring} strokeWidth="1.5" />
      <circle cx="36" cy="36" r="7" fill="none" stroke={ring} strokeWidth="1.5" opacity="0.7" />
    </svg>
  );
}
