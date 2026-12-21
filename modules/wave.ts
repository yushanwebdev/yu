import { required } from "./dom.js";

import { midline, renderer, steps } from "./wave-frame.js";
import type { Frame } from "./wave-frame.js";

(() => {
  let canvas = required<HTMLCanvasElement>(".field canvas");
  const toggle = required("ui-toggle", required(".transport"));
  const button = required<HTMLButtonElement>(".motion", toggle);
  const label = required("b", button);

  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const stride = steps + 1;
  let w = 0,
    h = 0,
    t = 0,
    last = 0,
    visible = true,
    stopped = reduce.matches,
    raf = 0;
  let tx = 0,
    ty = 0,
    x = 0,
    y = 0;

  // A radial basis network learns a local bend from each gesture. Cache the
  // fixed Gaussian responses at the same resolution as the wave.
  const weights = new Float32Array(14),
    bend = new Float32Array(stride);
  const features = Array.from({ length: stride }, (_, i) =>
    Float32Array.from(weights, (_, j) => Math.exp(-0.5 * ((i / steps - j / (weights.length - 1)) * 14) ** 2)),
  );
  function predict(f: Float32Array) {
    let sum = 0;
    for (let j = 0; j < weights.length; j++) {
      sum += weights[j] * f[j];
    }
    return sum;
  }
  function learn(u: number, target: number) {
    const f = features[Math.round(u * steps)];
    let norm = 0;
    for (const v of f) {
      norm += v * v;
    }
    // One normalized gradient step, without retaining the pointer path.
    const correction = (0.32 * (target - predict(f))) / norm;
    for (let j = 0; j < weights.length; j++) {
      weights[j] += correction * f[j];
    }
  }
  function relax(dt: number) {
    const decay = Math.exp(-dt * 1.8),
      ease = 1 - Math.exp(-dt * 12);
    for (let j = 0; j < weights.length; j++) {
      weights[j] *= decay;
    }
    for (let i = 0; i < stride; i++) {
      bend[i] += (0.16 * Math.tanh(predict(features[i])) - bend[i]) * ease;
    }
  }

  let worker: Worker | undefined;
  let local: ReturnType<typeof renderer> | undefined;
  let busy = false;
  let resized = false;

  function ready() {
    document.documentElement.classList.add("wave-ready");
  }
  function draw() {
    if (!w || !h) {
      return;
    }
    const frame: Frame = { w, h, d: Math.min(2, devicePixelRatio), t, x, y, bend };
    if (worker) {
      busy = true;
      worker.postMessage(frame);
    } else if (local) {
      local(frame);
      ready();
    }
  }

  // On tall screens both animations can be visible. Yield to the covers
  // until the last transform settles, including cancelled reversals.
  const moving = new Set<HTMLButtonElement>();
  const covers = document.querySelector<HTMLElement>(".covers");
  function trackCover(event: TransitionEvent) {
    if (event.propertyName !== "transform" || !(event.target instanceof HTMLButtonElement)) {
      return;
    }
    if (event.type === "transitionrun") {
      moving.add(event.target);
    } else {
      moving.delete(event.target);
    }
  }
  covers?.addEventListener("transitionrun", trackCover);
  covers?.addEventListener("transitionend", trackCover);
  covers?.addEventListener("transitioncancel", trackCover);
  function loop(now: number) {
    if (!busy && !moving.size && now - last >= 1000 / 30 - 1) {
      const dt = Math.min(0.065, (now - last) / 1000);
      t += dt;
      last = now;
      relax(dt);
      x += (tx - x) * 0.075;
      y += (ty - y) * 0.075;
      draw();
    }
    raf = requestAnimationFrame(loop);
  }
  function sync() {
    cancelAnimationFrame(raf);

    toggle.pressed = stopped;
    label.textContent = stopped ? "Play" : "Pause";
    button.setAttribute("aria-label", stopped ? "Play animation" : "Pause animation");
    if (!stopped && visible && !document.hidden && w && h) {
      raf = requestAnimationFrame(loop);
    }
  }
  toggle.addEventListener("pressedchange", (e) => {
    stopped = e.detail.value;
    sync();
  });
  reduce.addEventListener("change", () => {
    stopped = reduce.matches;
    sync();
  });
  document.addEventListener("visibilitychange", sync);
  // Mouse movement is incidental. Keep deliberate touch and pen gestures at full strength.
  const mouseInfluence = 0.07;
  function trace(e: PointerEvent) {
    if (stopped || !visible || !w || !h || !e.isPrimary) {
      return;
    }
    const r = canvas.getBoundingClientRect(),
      width = Math.min(w, 1780);
    const u = (e.clientX - r.left - (w - width) / 2) / width,
      v = (e.clientY - r.top) / h;
    if (u < 0 || u > 1 || v < 0 || v > 1) {
      return;
    }
    const gain = e.pointerType === "mouse" ? mouseInfluence : 1;
    tx = gain * (u * 2 - 1);
    ty = gain * (v * 2 - 1);
    learn(u, gain * Math.max(-2, Math.min(2, (v - midline(u, w, t, x, y)) / 0.16)));
  }
  function listen() {
    canvas.addEventListener("pointerdown", trace);
    canvas.addEventListener("pointermove", trace);
    canvas.addEventListener("pointerleave", () => {
      tx = ty = 0;
    });
  }
  // Retain the last frame while only a sliver of the field is visible.
  const minimumVisible = 0.25;
  const visibility = new IntersectionObserver(
    ([entry]) => {
      const inView = entry.intersectionRatio >= minimumVisible;
      if (visible === inView) {
        return;
      }
      visible = inView;
      if (visible) {
        sync();
      } else {
        cancelAnimationFrame(raf);
      }
    },
    { threshold: minimumVisible },
  );
  const size = new ResizeObserver(() => {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (busy) {
      resized = true;
    } else {
      draw();
    }
    sync();
  });
  function observe() {
    listen();
    visibility.observe(canvas);
    size.observe(canvas);
  }

  // A failed worker may already own the canvas. A fresh one can always get
  // a 2D context, including in browsers that block module workers via CSP.
  function fallback() {
    worker?.terminate();
    worker = undefined;
    busy = false;
    visibility.disconnect();
    size.disconnect();
    const replacement = document.createElement("canvas");
    replacement.setAttribute("aria-hidden", "true");
    canvas.replaceWith(replacement);
    canvas = replacement;
    const context = canvas.getContext("2d");
    if (!context) {
      document.documentElement.classList.remove("wave-ready");
      return;
    }
    local = renderer(context);
    observe();
  }
  if (typeof Worker === "undefined" || !canvas.transferControlToOffscreen) {
    fallback();
    return;
  }
  try {
    worker = new Worker(new URL("./wave-frame.js", import.meta.url), { type: "module" });
    worker.onerror = fallback;
    worker.onmessage = () => {
      busy = false;
      ready();
      if (resized) {
        resized = false;
        draw();
      }
    };
    const surface = canvas.transferControlToOffscreen();
    worker.postMessage({ canvas: surface }, [surface]);
    observe();
  } catch {
    fallback();
  }
})();
