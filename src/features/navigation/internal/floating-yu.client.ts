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
      try {
        label.click();
      } finally {
        label.remove();
      }
    }
  } catch {
    /* Device settings or browser policy may block feedback. */
  }
}

export function bindFloatingYU(nav: HTMLElement) {
  nav.addEventListener(
    "click",
    (event) => {
      if (event.detail && event.target instanceof Element && event.target.closest("a, button")) {
        pulse();
      }
    },
    true,
  );
}
