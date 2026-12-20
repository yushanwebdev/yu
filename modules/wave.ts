import { required } from "./dom.js";

/* Signal. Sweep a variable section along 87 strands and sample their surface
   for the light particles. Cache particle offsets so a paused frame is stable. */
(() => {
  const canvas = required<HTMLCanvasElement>(".field canvas");
  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }
  const g = context;
  const toggle = required("ui-toggle", required(".transport"));
  const button = required<HTMLButtonElement>(".motion", toggle);
  const label = required("b", button);
  document.documentElement.classList.add("wave-ready");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const rows = 87,
    steps = 220,
    stride = steps + 1,
    ys = new Float32Array(rows * stride);
  let seed = 9774;
  const random = () => (seed = (Math.imul(1_664_525, seed) + 1_013_904_223) >>> 0) / 4_294_967_296;
  const dust = Array.from({ length: 11_200 }, (_, i) => {
    const u = random(),
      row = Math.floor(random() * rows);
    return {
      u,
      row,
      offset: (random() + random() + random() - 1.5) * (0.006 + 0.117 * random() ** 4),
      size: 0.45 + random() ** 3 * 1.38,
      bright: i % 6 === 0,
    };
  });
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
  function draw() {
    if (!w || !h) {
      return;
    }
    const colors = ["#ff5717", "#ffbe75", "#fff1d9", "#ff6319", "#ff4300"];
    g.clearRect(0, 0, w, h);
    const grad = g.createLinearGradient(0, 0, w, 0);
    [0, 0.23, 0.37, 0.65, 1].forEach((v, i) => grad.addColorStop(v, colors[i]));
    const sway = t * 0.38;
    const narrow = w < 680;
    const waveWidth = Math.min(w, 1780);
    const start = (w - waveWidth) / 2;
    const dim = g.createLinearGradient(start, 0, start + waveWidth, 0);
    const envelope = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = (u - 0.5) * (narrow ? 5.4 : 7.7);
      const centre = midline(u) + bend[i];
      const taper = 0.56 + 0.44 * sin(PI * u);
      const twist = cos(1.34 * a + 0.48 * cos(0.76 * sway) + 0.58 * x - 0.34);
      const tilt = sin(a * 1.26 + 0.73 * sin(sway * 0.8) + 0.22 * y);
      envelope[i] = 0.28 + 0.72 * sin(PI * u);
      for (let j = 0; j < rows; j++) {
        const v = (2 * j) / (rows - 1) - 1;
        const ribbon = v * 0.184 * twist + (v * v - 0.5) * 0.17 * tilt + 0.033 * sin(3 * v + 2 * a + sway);
        ys[j * stride + i] = (centre + ribbon * taper) * h;
      }
    }
    function strand(j: number) {
      g.beginPath();
      for (let i = 0; i <= steps; i++) {
        g.lineTo(start + (waveWidth * i) / steps, ys[j * stride + i]);
      }
      g.stroke();
    }
    g.globalCompositeOperation = "lighter";
    g.strokeStyle = grad;
    for (let j = 0; j < rows; j += 4) {
      g.globalAlpha = 0.024;
      g.lineWidth = 14;
      strand(j);
    }
    for (let j = 0; j < rows; j++) {
      const edge = Math.abs(j / (rows - 1) - 0.5) * 2;
      g.globalAlpha = 0.21 + 0.37 * edge * edge + 0.095 * cos(j * 1.8);
      g.lineWidth = narrow ? 0.77 : 1.02;
      strand(j);
    }
    const end = narrow ? 4350 : dust.length;
    for (let k = 0; k < end; k++) {
      const p = dust[k],
        at = p.u * steps,
        i = Math.min(steps - 1, Math.floor(at)),
        q = p.row * stride + i;
      const top = ys[q] * (1 - at + i) + ys[q + 1] * (at - i) + p.offset * h;
      g.globalAlpha = (p.bright ? 0.9 : 0.56) * envelope[i];
      g.fillStyle = p.bright ? "#ffefd5" : grad;
      g.fillRect(start + p.u * waveWidth, top, p.size, p.size);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "destination-in";
    const inset = w > 1780 ? 0.15 : 0.055;
    dim.addColorStop(0, "transparent");
    dim.addColorStop(inset, "black");
    dim.addColorStop(1 - inset, "black");
    dim.addColorStop(1, "transparent");
    g.fillStyle = dim;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "source-over";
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
    if (!moving.size && now - last >= 1000 / 30 - 1) {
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
    draw();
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
  new ResizeObserver(() => {
    const d = Math.min(2, devicePixelRatio);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = w * d;
    canvas.height = h * d;
    g.setTransform(d, 0, 0, d, 0, 0);
    sync();
  }).observe(canvas);
})();
