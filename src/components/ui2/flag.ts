/** Switch for the new interface (UI 2). On for everyone unless this browser chose the old one.
 *  ?ui=1 goes back to the old interface, ?ui=2 turns the new one on again; admins also have a switch in the settings.
 *  The choice is kept in this browser only. */
const KEY = "samenland-ui";
const FONTS = "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Nunito+Sans:wght@400;600;700;800&display=swap";

export function readUi2(): boolean {
  try {
    const q = new URLSearchParams(location.search).get("ui");
    if (q === "2" || q === "1") localStorage.setItem(KEY, q);
    return localStorage.getItem(KEY) !== "1";
  } catch {
    try { return new URLSearchParams(location.search).get("ui") !== "1"; } catch { return true; } // storage unavailable: the address alone decides
  }
}

export function writeUi2(on: boolean) {
  try { localStorage.setItem(KEY, on ? "2" : "1"); } catch { /* storage unavailable: the choice lasts for this page only */ }
}

/** The two UI 2 typefaces are loaded only while the new interface is on. */
export function ensureUi2Fonts() {
  if (typeof document === "undefined" || document.getElementById("ui2-fonts")) return;
  const l = document.createElement("link");
  l.id = "ui2-fonts"; l.rel = "stylesheet"; l.href = FONTS;
  document.head.appendChild(l);
}
