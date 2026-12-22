import { raster } from "./internal/wave-raster.client.js";
import { required } from "../../shared/lib/dom.client.js";

/* Signal. Sweep a variable section along 87 strands and sample their surface
   for the light particles. Cache particle offsets so a paused frame is stable. */
(() => {
  const canvas = required<HTMLCanvasElement>(".field canvas");
  // The whole frame lives in CPU memory. Prefer a software-backed surface
  // for direct pixel transfers without setting up a separate GPU pipeline.
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    return;
  }
  const g = context;
  const toggle = required("ui-toggle", required(".transport"));
  const button = required<HTMLButtonElement>(".motion", toggle);
  const label = required("b", button);

  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const rows = 87,
    steps = 220,
    stride = steps + 1,
    ys = new Float32Array(rows * stride);
  let paint: ReturnType<typeof raster>;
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
  const { sin, cos, PI } = Math;
  // A radial basis network learns a local bend from each gesture. Cache the
  // fixed Gaussian responses at the same resolution as the wave.
  const weights = new Float32Array(14),
    bend = new Float32Array(stride);
  // A stationary pointer has no learned displacement. Allocate the response
  // table only when the canvas receives its first gesture.
  let features: Array<Float32Array> | undefined;
  function predict(f: Float32Array) {
    let sum = 0;
    for (let j = 0; j < weights.length; j++) {
      sum += weights[j] * f[j];
    }
    return sum;
  }
  function learn(u: number, target: number) {
    features ??= Array.from({ length: stride }, (_, i) =>
      Float32Array.from(weights, (_, j) =>
        Math.exp(-0.5 * ((i / steps - j / (weights.length - 1)) * 14) ** 2),
      ),
    );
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
    if (!features) {
      return;
    }
    const decay = Math.exp(-dt * 1.8),
      ease = 1 - Math.exp(-dt * 12);
    for (let j = 0; j < weights.length; j++) {
      weights[j] *= decay;
    }
    for (let i = 0; i < stride; i++) {
      bend[i] += (0.16 * Math.tanh(predict(features[i])) - bend[i]) * ease;
    }
  }
  function midline(u: number) {
    const a = (u - 0.5) * (w < 680 ? 5.4 : 7.7),
      sway = t * 0.38;
    return (
      0.55 +
      0.142 * sin(a + 0.53 * sin(sway + 0.7) + 0.39 * x) +
      0.058 * sin(a * 1.81 - sway * 0.72 + 0.16) +
      0.055 * y
    );
  }
  // Factor sin(3v + phase) so the inner loop only multiplies cached samples.
  const section = Array.from({ length: rows }, (_, j) => {
    const v = (2 * j) / (rows - 1) - 1;
    return { twist: v * 0.184, tilt: (v * v - 0.5) * 0.17, sin: 0.033 * sin(3 * v), cos: 0.033 * cos(3 * v) };
  });
  // Yield to input between strips on slow devices. Never queue a second
  // frame or expose a partially drawn one. A resize supersedes pending work.
  let ready = false;
  let pending: ReturnType<typeof paint> | undefined;
  const scheduler = (window as Window & { scheduler?: { yield?(): Promise<void> } }).scheduler;
  async function present(frame: ReturnType<typeof paint>) {
    pending = frame;
    let deadline = performance.now() + 4;
    for (let part = frame.next(); ; part = frame.next()) {
      if (part.done) {
        g.putImageData(part.value, 0, 0);
        if (!ready) {
          document.documentElement.classList.add("wave-ready");
          ready = true;
        }
        pending = undefined;
        return;
      }
      if (!stopped && performance.now() >= deadline) {
        await (scheduler?.yield?.() ??
          new Promise<void>((resolve) => {
            setTimeout(resolve, 0);
          }));
        if (pending !== frame) {
          return;
        }
        deadline = performance.now() + 4;
      }
    }
  }
  function draw() {
    if (!w || !h) {
      return;
    }
    const sway = t * 0.38;
    const narrow = w < 680;

    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = (u - 0.5) * (narrow ? 5.4 : 7.7);
      const centre = midline(u) + bend[i];
      const taper = 0.56 + 0.44 * sin(PI * u);
      const twist = cos(1.34 * a + 0.48 * cos(0.76 * sway) + 0.58 * x - 0.34);
      const tilt = sin(a * 1.26 + 0.73 * sin(sway * 0.8) + 0.22 * y);

      const phase = 2 * a + sway;
      const s = sin(phase),
        c = cos(phase);
      for (let j = 0; j < rows; j++) {
        const coef = section[j];
        const ribbon = coef.twist * twist + coef.tilt * tilt + coef.sin * c + coef.cos * s;
        ys[j * stride + i] = (centre + ribbon * taper) * h;
      }
    }
    void present(paint(ys));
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
    if (!pending && !moving.size && now - last >= 1000 / 30 - 1) {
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
    learn(u, gain * Math.max(-2, Math.min(2, (v - midline(u)) / 0.16)));
  }
  canvas.addEventListener("pointerdown", trace);
  canvas.addEventListener("pointermove", trace);
  canvas.addEventListener("pointerleave", () => {
    tx = ty = 0;
  });
  // Retain the last frame while only a sliver of the field is visible.
  const minimumVisible = 0.25;
  new IntersectionObserver(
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
  ).observe(canvas);
  // Keep canvas allocation and the first draw out of the layout pass.
  // Coalesce repeated size changes into one render at the next paint.
  let resizeFrame = 0;
  function resize() {
    const d = Math.min(2, devicePixelRatio);
    canvas.width = w * d;
    canvas.height = h * d;
    if (!w || !h) {
      return;
    }
    paint = raster(canvas.width, canvas.height, d, rows, steps);
    draw();
    sync();
  }
  new ResizeObserver(() => {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    cancelAnimationFrame(raf);
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(resize);
  }).observe(canvas);
})();
