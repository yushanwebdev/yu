import { required } from "../../shared/lib/dom.client.js";
import { bindFloatingYU } from "./internal/floating-yu.client.js";

const tools = required(".yu-nav");
const theme = required("ui-toggle", tools);
const button = required("button", theme);
const root = document.documentElement;
const system = matchMedia("(prefers-color-scheme: dark)");
const key = "yu.finish";

// Without an override CSS follows the device, even when scripts are disabled.
function syncControl() {
  const dark = root.dataset.theme ? root.dataset.theme === "graphite-dark" : system.matches;
  theme.pressed = dark;
}

function restore() {
  try {
    const saved = localStorage.getItem(key);
    if (saved === "graphite-light" || saved === "graphite-dark") {
      root.dataset.theme = saved;
    } else {
      delete root.dataset.theme;
    }
  } catch {
    /* Keep the in-page selection if storage is unavailable. */
  }
  syncControl();
}

let transition: ViewTransition | undefined;
function reveal(choice: string) {
  const apply = () => {
    root.dataset.theme = choice;
  };
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    apply();
    return;
  }
  transition?.skipTransition();
  // Center the reveal on YU, which moves to the right on article pages.
  for (const animation of tools.getAnimations({ subtree: true })) {
    animation.finish();
  }
  const rect = button.getBoundingClientRect();
  const x = rect.left + rect.width / 2,
    y = rect.top + rect.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.style.setProperty("--yu-origin", `${x}px ${y}px`);
  root.style.setProperty("--yu-radius", Math.ceil(radius) + "px");
  root.classList.add("yu-reveal");
  const current = document.startViewTransition(apply);
  transition = current;
  current.finished
    .finally(() => {
      if (transition === current) {
        root.classList.remove("yu-reveal");
        transition = undefined;
      }
    })
    .catch(reportError);
}

theme.addEventListener("pressedchange", (event) => {
  const choice = event.detail.value ? "graphite-dark" : "graphite-light";
  reveal(choice);
  try {
    localStorage.setItem(key, choice);
  } catch {
    /* In-page only. */
  }
});
system.addEventListener("change", syncControl);
window.addEventListener("pageshow", (event) => {
  if (event.persisted) {
    restore();
  }
});
window.addEventListener("storage", (event) => {
  if (event.key === key || event.key === null) {
    restore();
  }
});
await customElements.whenDefined("ui-toggle");
restore();
bindFloatingYU(tools);
theme.inert = false;
