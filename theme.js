"use strict";
(() => {
  const root = document.documentElement;
  const media = matchMedia("(prefers-color-scheme: dark)");
  let preference;
  try { preference = localStorage.getItem("hlrd-theme"); } catch {}
  function apply() {
    const dark = preference === "dark" || (preference !== "light" && media.matches);
    root.dataset.theme = dark ? "dark" : "light";
    const control = document.querySelector("#theme-toggle");
    if (control) {
      control.textContent = dark ? "☀ Light" : "☾ Dark";
      control.setAttribute("aria-pressed", String(dark));
      control.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
    }
  }
  apply();
  media.addEventListener("change", apply);
  document.addEventListener("DOMContentLoaded", () => {
    apply();
    document.querySelector("#theme-toggle")?.addEventListener("click", () => {
      preference = root.dataset.theme === "dark" ? "light" : "dark";
      try { localStorage.setItem("hlrd-theme", preference); } catch {}
      apply();
    });
  });
})();
