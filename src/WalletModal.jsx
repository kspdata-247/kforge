import { useEffect, useState } from "react";
import { availableWallets } from "./wallet.js";

const WALLETS = [
  { id: "kasware", name: "KasWare", icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 36 36'%3E%3Crect width='36' height='36' rx='8' fill='%23009a6b'/%3E%3Ctext x='18' y='25' font-family='Arial' font-weight='bold' font-size='16' fill='white' text-anchor='middle'%3EKW%3C/text%3E%3C/svg%3E", url: "https://www.kasware.xyz/" },
  { id: "kaspire", name: "Kaspire", icon: "https://kaspire.kaslab.space/kaspire-logo.png", url: "https://kaspire.kaslab.space/" },
];

export default function WalletModal({ onClose, onSelect, error }) {
  const [detected, setDetected] = useState([]);

  useEffect(() => {
    // Give injected providers time to load
    const check = () => setDetected(availableWallets().map(w => w.id));
    check();
    const t = setTimeout(check, 500);
    return () => clearTimeout(t);
  }, []);

  return (
    <div onClick={onClose} style={{
      position: "fixed", inset: 0, background: "rgba(3,6,5,.85)",
      backdropFilter: "blur(8px)", display: "flex", alignItems: "center",
      justifyContent: "center", zIndex: 100, padding: 24,
    }}>
      <div onClick={e => e.stopPropagation()} style={{
        background: "#0d1f17", border: "1px solid #1a3d28", borderRadius: 18,
        padding: "32px 28px", width: "100%", maxWidth: 360,
        boxShadow: "0 8px 48px rgba(0,0,0,.6)",
      }}>
        <h2 style={{ margin: "0 0 8px", fontSize: 20, color: "#e8f5e3", fontWeight: 700 }}>
          Connect Wallet
        </h2>
        <p style={{ margin: "0 0 24px", fontSize: 13, color: "#6b8f74" }}>
          Choose a Kaspa wallet to continue
        </p>

        {WALLETS.map(w => {
          const installed = detected.includes(w.id);
          return (
            <button key={w.id}
              onClick={() => installed ? onSelect(w.id) : window.open(w.url, "_blank")}
              style={{
                width: "100%", display: "flex", alignItems: "center", gap: 14,
                padding: "14px 16px", marginBottom: 10, borderRadius: 12,
                background: installed ? "#132a1e" : "#0a1a10",
                border: `1px solid ${installed ? "#2a6b3f" : "#1a3020"}`,
                cursor: "pointer", color: "#e8f5e3", transition: "border .15s",
              }}>
              <img src={w.icon} alt={w.name}
                style={{ width: 36, height: 36, borderRadius: 8, objectFit: "contain",
                  background: "#0d1f17", padding: 2 }}
/>
              <div style={{ flex: 1, textAlign: "left" }}>
                <div style={{ fontWeight: 700, fontSize: 15 }}>{w.name}</div>
                <div style={{ fontSize: 12, color: installed ? "#4caf7a" : "#6b8f74", marginTop: 2 }}>
                  {installed ? "Detected — click to connect" : "Not installed — click to install"}
                </div>
              </div>
              {installed && <span style={{ fontSize: 18, color: "#4caf7a" }}>→</span>}
            </button>
          );
        })}

        {error && (
          <div style={{ color: "#ff6b6b", fontSize: 13, marginTop: 12, textAlign: "center" }}>
            {error}
          </div>
        )}

        <button onClick={onClose} style={{
          width: "100%", marginTop: 16, padding: "10px 0", borderRadius: 10,
          background: "transparent", border: "1px solid #1a3d28",
          color: "#6b8f74", cursor: "pointer", fontSize: 13,
        }}>
          Cancel
        </button>
      </div>
    </div>
  );
}
