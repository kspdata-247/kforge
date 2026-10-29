// Help via Telegram: opens a chat with KForge support with a message already filled in
// (the page, the wallet and the last error), so the first message has everything needed.
const HANDLE = (import.meta.env.VITE_SUPPORT_TELEGRAM || "kforge_support").replace(/^@/, "");

let lastError = "";
/** Remember the latest error shown to the user, so a Help tap can include it. */
export function noteError(msg) { lastError = String(msg || "").slice(0, 300); }

export function helpLink({ wallet, error } = {}) {
  const lines = ["Hi KForge, I need help.", `Page: ${window.location.href}`];
  if (wallet) lines.push(`Wallet: ${wallet}`);
  const e = error || lastError;
  if (e) lines.push(`Error: ${e}`);
  lines.push("", "What happened: ");
  return `https://t.me/${HANDLE}?text=${encodeURIComponent(lines.join("\n"))}`;
}
