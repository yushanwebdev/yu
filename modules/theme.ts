import { required } from "./dom.js";

const tools = required(".tools");
const theme = required("ui-toggle", tools);
const button = required("button", theme);
const root = document.documentElement;
const system = matchMedia("(prefers-color-scheme: dark)");
const key = "yu.finish";

// Without an override CSS follows the device, even when scripts are disabled.
function syncControl() {
  const dark = root.dataset.theme ? root.dataset.theme === "graphite-dark" : system.matches;
  theme.pressed = dark;
  button.title = dark ? "Switch to Graphite Light" : "Switch to Graphite Dark";
}

function restore() {
  try {
    const saved = localStorage.getItem(key);
    if (saved === "graphite-light" || saved === "graphite-dark") {
      root.dataset.theme = saved;
    } else {
      delete root.dataset.theme;
    }
  } catch { /* Keep the in-page selection if storage is unavailable. */ }
  syncControl();
}

theme.addEventListener("pressedchange", event => {
  const choice = event.detail.value ? "graphite-dark" : "graphite-light";
  root.dataset.theme = choice;
  syncControl();
  try { localStorage.setItem(key, choice); } catch { /* In-page only. */ }
});
system.addEventListener("change", syncControl);
window.addEventListener("pageshow", event => {
  if (event.persisted) restore();
});
window.addEventListener("storage", event => {
  if (event.key === key || event.key === null) restore();
});
customElements.whenDefined("ui-toggle").then(() => {
  restore();
  tools.hidden = false;
});
