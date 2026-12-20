import { required } from "./dom.js";

// Vibration is optional. Some touch versions of WebKit only provide feedback
// through a native switch. Keep that temporary switch out of the focus order.
function pulse(duration: number) {
  try {
    if (typeof navigator.vibrate === "function") {
      navigator.vibrate(duration);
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

// Ordinary clicks, including assistive technology activation, belong to UI SDK.
// Only a completed article hold navigates, and only on release.
export function bindFloatingYU(nav: HTMLElement, button: HTMLButtonElement) {
  const destination = button.dataset.return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const tip = required(".yu-tip", nav);
  const hint = tip.textContent;
  const status = nav.querySelector<HTMLElement>('[role="status"]');
  const ring = nav.querySelector<SVGCircleElement>(".yu-sweep");
  const ringDelay = 145, tapLimit = 270, holdTime = 570;
  let press: { id: number | "space"; x: number; y: number; start: number } | undefined;
  let frame = 0, timeout = 0;
  let suppressClick = false;

  function reset() {
    clearTimeout(timeout);
    cancelAnimationFrame(frame);
    press = undefined;
    nav.dataset.phase = "rest";
    tip.textContent = hint;
  }

  function cancel() {
    if (press) suppressClick = true;
    else if (nav.dataset.phase !== "hint" && nav.dataset.phase !== "short") return;
    reset();
    if (status) status.textContent = "";
  }

  function progress() {
    if (!press || !ring || !status) return;
    const elapsed = performance.now() - press.start;
    if (elapsed >= holdTime) {
      nav.dataset.phase = "ready";
      ring.style.strokeDashoffset = "0";
      status.textContent = "Release to return to Writing";
      if (press.id !== "space") pulse(18);
      return;
    }
    // Delay the ring so ordinary taps never flash a progress indicator.
    if (elapsed >= ringDelay) {
      nav.dataset.phase = "fill";
      ring.style.strokeDashoffset = String(100 * (holdTime - elapsed) / (holdTime - ringDelay));
    }
    frame = requestAnimationFrame(progress);
  }

  function start(id: number | "space", timeStamp: number, x = 0, y = 0) {
    reset();
    suppressClick = false;
    press = { id, x, y, start: timeStamp };
    nav.dataset.phase = "press";
    if (status) status.textContent = "";
    if (destination) progress();
  }

  function release(timeStamp: number) {
    if (!press) return;
    // A queued release can arrive after the ready frame on a busy device.
    const elapsed = timeStamp - press.start;
    const ready = elapsed >= holdTime && nav.dataset.phase === "ready";
    const keyboard = press.id === "space";
    reset();
    if (destination && elapsed > tapLimit) {
      suppressClick = true;
      if (ready) {
        location.assign(destination);
      } else {
        nav.dataset.phase = "short";
        tip.textContent = "Hold a little longer to return";
        timeout = window.setTimeout(reset, 950);
      }
    } else if (keyboard) {
      button.click();
    }
  }

  function outside(event: PointerEvent) {
    return press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 34;
  }

  button.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0 || press) return;
    button.setPointerCapture(event.pointerId);
    start(event.pointerId, event.timeStamp, event.clientX, event.clientY);
  });
  button.addEventListener("pointermove", event => {
    if (press?.id === event.pointerId && outside(event)) cancel();
    if (!press && event.pointerType === "mouse" && !reduced.matches) {
      const box = button.getBoundingClientRect();
      button.style.setProperty("--x", 10 + 80 * (event.clientX - box.left) / box.width + "%");
      button.style.setProperty("--y", -10 + 60 * (event.clientY - box.top) / box.height + "%");
    }
  });
  button.addEventListener("pointerup", event => {
    if (event.pointerId !== press?.id) return;
    if (outside(event)) cancel();
    else release(event.timeStamp);
  });
  button.addEventListener("pointercancel", cancel);
  button.addEventListener("lostpointercapture", () => { if (press) cancel(); });
  button.addEventListener("blur", cancel);
  if (destination) button.addEventListener("contextmenu", event => event.preventDefault());
  nav.addEventListener("click", event => {
    if (suppressClick && event.detail !== 0) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (!button.contains(event.target as Node)) return;
    if (event.detail !== 0) pulse(8);
    if (!destination) return;
    reset();
    nav.dataset.phase = "hint";
    timeout = window.setTimeout(reset, 2200);
  }, true);

  nav.addEventListener("keydown", event => {
    if (!destination || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      cancel();
      location.assign(destination);
    } else if (event.key === " ") {
      event.preventDefault();
      if (!press && !event.repeat) start("space", event.timeStamp);
    }
  }, true);
  nav.addEventListener("keyup", event => {
    if (!destination || event.key !== " ") return;
    event.preventDefault();
    if (press?.id === "space") release(event.timeStamp);
  }, true);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") cancel();
  });
  window.addEventListener("blur", cancel);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancel();
  });
}
