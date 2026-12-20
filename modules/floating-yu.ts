import { required } from "./dom.js";

// Vibration is optional. Some touch versions of WebKit only provide feedback
// through a native switch. Keep that temporary switch out of the focus order.
function pulse() {
  try {
    if (typeof navigator.vibrate === "function") {
      navigator.vibrate(8);
    } else if (navigator.maxTouchPoints && "switch" in HTMLInputElement.prototype) {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.setAttribute("switch", "");
      label.hidden = true;
      label.append(input);
      document.body.append(label);
      try { label.click(); } finally { label.remove(); }
    }
  } catch { /* Device settings or browser policy may block feedback. */ }
}

export function bindFloatingYU(nav: HTMLElement, button: HTMLButtonElement) {
  const chevron = required(".yu-back", nav);
  const reading = chevron instanceof HTMLAnchorElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  // Each route is a separate document. Animate the arriving control without
  // delaying the link or taking over browser history and scroll restoration.
  function enter(restored: boolean) {
    if (reduced.matches) return;
    if (!restored) {
      const previous = document.referrer ? new URL(document.referrer) : null;
      const internal = previous?.origin === location.origin;
      // Between articles the capsule is already open.
      if (reading && internal && previous.pathname !== new URL(chevron.href).pathname) return;
      if (!reading && (!internal || location.hash !== "#writing")) return;
    }
    const width = button.offsetWidth;
    const expanded = width + chevron.offsetWidth;
    nav.animate(
      [{ width: (reading ? width : expanded) + "px" }, { width: (reading ? expanded : width) + "px" }],
      { duration: 480, easing: "cubic-bezier(.21,1.22,.31,1)" }
    );
    const tucked = { opacity: 0, transform: "translateX(10px) scale(.78)" };
    const visible = { opacity: 1, transform: "none" };
    chevron.animate(reading ? [tucked, visible] : [visible, tucked], {
      duration: reading ? 260 : 115, delay: reading ? 95 : 0, fill: "backwards", easing: "ease-out"
    });
  }

  nav.addEventListener("click", event => {
    if (event.detail && (event.target as Element).closest("a, button")) pulse();
  }, true);
  window.addEventListener("pageshow", event => {
    if (event.persisted) enter(true);
  });
  enter(false);
}
