import { required } from "./dom.js";

// Ordinary clicks, including assistive technology activation, belong to UI SDK.
// Only a completed article hold navigates, and only on release.
export function bindFloatingYU(nav: HTMLElement, button: HTMLButtonElement) {
  const destination = button.dataset.return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const tip = required(".yu-tip", nav);
  const hint = tip.textContent;
  const status = nav.querySelector<HTMLElement>('[role="status"]');
  const caption = nav.querySelector<HTMLElement>(".yu-caption span");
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
    if (!press) return;
    suppressClick = true;
    reset();
    if (status) status.textContent = "";
  }

  function progress() {
    if (!press || !ring || !caption || !status) return;
    const elapsed = performance.now() - press.start;
    if (elapsed >= holdTime) {
      nav.dataset.phase = "ready";
      ring.style.strokeDashoffset = "0";
      caption.textContent = "Release";
      status.textContent = "Release to return to Writing";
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
    if (caption) caption.textContent = "Writing";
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
  for (const event of ["pointercancel", "lostpointercapture", "blur"]) {
    button.addEventListener(event, cancel);
  }
  if (destination) button.addEventListener("contextmenu", event => event.preventDefault());
  nav.addEventListener("click", event => {
    if (suppressClick && event.detail !== 0) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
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
