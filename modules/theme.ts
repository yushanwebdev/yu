import { required } from "./dom.js";

const theme = required<HTMLSelectElement>("#finish");
const root = document.documentElement;
const system = matchMedia("(prefers-color-scheme: dark)");
const key = "yu.finish";

// Without an override CSS follows the device, even when scripts are disabled.
function syncControl() {
  theme.value = root.dataset.theme ?? (system.matches ? "graphite-dark" : "graphite-light");
}

function restore() {
  try {
    const saved = localStorage.getItem(key);
    if (saved && [...theme.options].some(option => option.value === saved)) {
      root.dataset.theme = saved;
    } else {
      delete root.dataset.theme;
    }
  } catch { /* Keep the in-page selection if storage is unavailable. */ }
  syncControl();
}

theme.addEventListener("change", () => {
  root.dataset.theme = theme.value;
  try { localStorage.setItem(key, theme.value); } catch { /* In-page only. */ }
});
system.addEventListener("change", syncControl);
window.addEventListener("pageshow", event => {
  if (event.persisted) restore();
});
window.addEventListener("storage", event => {
  if (event.key === key || event.key === null) restore();
});
restore();
theme.closest("label")!.hidden = false;
