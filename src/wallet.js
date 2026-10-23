// KForge wallet abstraction — KasWare + Kaspire, with session persistence.
const WALLET_KEY = "kforge_wallet_provider"; // "kasware" | "kaspire"

function getProvider(name) {
  const n = name || localStorage.getItem(WALLET_KEY);
  if (n === "kaspire" && window.kaspire?.isKaspire) return window.kaspire;
  if (n === "kasware" && window.kasware) return window.kasware;
  // auto-detect if no preference saved
  if (window.kaspire?.isKaspire) return window.kaspire;
  if (window.kasware) return window.kasware;
  return null;
}

function providerName(p) {
  if (!p) return null;
  if (p === window.kaspire) return "kaspire";
  return "kasware";
}

export function availableWallets() {
  const w = [];
  if (window.kasware) w.push({ id: "kasware", name: "KasWare", icon: "https://raw.githubusercontent.com/kasware-wallet/extension/main/public/images/logo.png", url: "https://www.kasware.xyz/" });
  if (window.kaspire?.isKaspire) w.push({ id: "kaspire", name: "Kaspire", icon: "https://kaspire.kaslab.space/kaspire-logo.png", url: "https://kaspire.kaslab.space/" });
  return w;
}

export function savedProvider() {
  return localStorage.getItem(WALLET_KEY);
}

export async function reconnect() {
  // silently restore connection on page load
  const saved = localStorage.getItem(WALLET_KEY);
  if (!saved) return null;
  const p = getProvider(saved);
  if (!p) return null;
  try {
    if (saved === "kaspire") {
      const accs = await p.request({ method: "getAccounts" });
      return accs?.[0] || null;
    }
    const accs = await p.getAccounts?.();
    return (accs && accs[0]) ? accs[0] : null;
  } catch { return null; }
}

export async function connectWallet(providerId) {
  const p = getProvider(providerId);
  if (!p) throw new Error("Wallet not found");
  let accounts;
  if (providerId === "kaspire") {
    accounts = await p.request({ method: "requestAccounts" });
  } else {
    accounts = await p.requestAccounts();
  }
  if (!accounts?.[0]) throw new Error("No account returned");
  localStorage.setItem(WALLET_KEY, providerId);
  return accounts[0];
}

export async function getNetwork(providerId) {
  const p = getProvider(providerId);
  if (!p) return null;
  try {
    if (providerId === "kaspire") return await p.request({ method: "getNetwork" });
    return await p.getNetwork?.();
  } catch { return null; }
}

export async function switchToTestnet(providerId) {
  const p = getProvider(providerId);
  if (!p) return;
  try {
    if (providerId === "kaspire") {
      await p.request({ method: "getNetwork" }); // kaspire uses manual network switch in UI
    } else {
      await p.switchNetwork?.("kaspa_testnet_10");
    }
  } catch {}
}

export async function sendKaspa(to, amountSompi) {
  const pid = localStorage.getItem(WALLET_KEY);
  const p = getProvider(pid);
  if (!p) throw new Error("No wallet connected");
  if (pid === "kaspire") {
    return p.request({ method: "sendKaspa", params: { to, amountSompi: String(amountSompi) } });
  }
  return p.sendKaspa(to, amountSompi);
}

export async function signMessage(msg) {
  const pid = localStorage.getItem(WALLET_KEY);
  const p = getProvider(pid);
  if (!p) throw new Error("No wallet connected");
  if (pid === "kaspire") {
    const accs = await p.request({ method: "getAccounts" });
    const result = await p.request({ method: "signMessage", params: { address: accs[0], message: msg } });
    return result?.signature || result;
  }
  return p.signMessage(msg);
}

export function disconnectWallet() {
  localStorage.removeItem(WALLET_KEY);
}

export function onAccountsChanged(cb) {
  const pid = localStorage.getItem(WALLET_KEY);
  const p = getProvider(pid);
  if (!p) return () => {};
  p.on("accountsChanged", cb);
  return () => p.removeListener?.("accountsChanged", cb);
}
