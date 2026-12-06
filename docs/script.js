"use strict";
(() => {
  const toggles = [...document.querySelectorAll("[data-set-lang]")];
  const localized = [...document.querySelectorAll("[data-lang]")];
  const selectLanguage = (lang, persist = true) => {
    const active = lang === "en" ? "en" : "de";
    document.documentElement.lang = active;
    localized.forEach(el => { el.hidden = el.dataset.lang !== active; });
    toggles.forEach(el => { el.setAttribute("aria-pressed", String(el.dataset.setLang === active)); });
    if (persist) { try { localStorage.setItem("wsp-page-language", active); } catch (_) {} }
  };
  let initial = "de";
  try { const saved = localStorage.getItem("wsp-page-language"); if (saved === "en" || saved === "de") initial = saved; } catch (_) {}
  const requested = new URLSearchParams(location.search).get("lang");
  if (requested === "de" || requested === "en") initial = requested;
  toggles.forEach(el => el.addEventListener("click", () => selectLanguage(el.dataset.setLang)));
  selectLanguage(initial, false);
})();

(() => {
  const button = document.getElementById("demo-toggle");
  const mount = document.getElementById("demo-mount");
  if (!button || !mount) return;
  const labels = {de:["Interaktive Demo starten","Demo schließen"],en:["Launch interactive demo","Close demo"]};
  button.addEventListener("click", () => {
    const open = button.getAttribute("aria-expanded") !== "true";
    if (open) {
      const frame = document.createElement("iframe");
      frame.className = "demo-iframe";
      frame.title = "Weather Station Premium V3.0.10 DEV – Simulation";
      frame.src = "demo/demo.html";
      frame.referrerPolicy = "no-referrer";
      mount.replaceChildren(frame);
      mount.hidden = false;
    } else { mount.replaceChildren(); mount.hidden = true; }
    button.setAttribute("aria-expanded", String(open));
    button.querySelectorAll("[data-lang]").forEach(el => {el.textContent = labels[el.dataset.lang][open ? 1 : 0];});
  });
})();
