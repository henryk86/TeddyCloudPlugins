/* Follow TeddyCloud's look, as the official plugin template does:
   ?tcTheme=dark|light, then the page around this frame, then the device setting. */
(function () {
  "use strict";
  const root = document.documentElement;
  const system = window.matchMedia("(prefers-color-scheme: dark)");
  const asked = (new URLSearchParams(location.search).get("tcTheme") || "").toLowerCase();
  let fixed = asked === "dark" || asked === "light" ? asked : "";

  const setTheme = (name) => { if (root.getAttribute("data-tc-theme") !== name) root.setAttribute("data-tc-theme", name); };
  function parseColour(text) {
    const m = String(text).match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?/i);
    return m && (m[4] === undefined || Number(m[4]) > 0.5) ? m.slice(1, 4).map(Number) : null;
  }
  const isDark = (c) => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255 < 0.5;

  /* The nearest solid background behind the frame. */
  function readParent() {
    try {
      const frame = window.frameElement;
      if (!frame) return false;
      const view = frame.ownerDocument.defaultView;
      for (let n = frame.parentElement; n; n = n.parentElement) {
        const style = view.getComputedStyle(n), colour = parseColour(style.backgroundColor);
        if (!colour) continue;
        setTheme(isDark(colour) ? "dark" : "light");
        root.style.setProperty("--bg", style.backgroundColor);
        return true;
      }
    } catch (_) { /* framed by another site */ }
    return false;
  }
  function update() {
    if (fixed) setTheme(fixed);
    else if (!readParent()) { root.style.removeProperty("--bg"); setTheme(system.matches ? "dark" : "light"); }
  }

  update();
  system.addEventListener("change", update);
  window.addEventListener("message", (e) => {
    const d = e.data;
    if (e.source === window.parent && d && d.type === "tc-theme" && (d.theme === "dark" || d.theme === "light")) { fixed = d.theme; update(); }
  });
  try { if (window.frameElement) setInterval(() => { if (!document.hidden) update(); }, 1000); } catch (_) { /* framed by another site */ }
})();