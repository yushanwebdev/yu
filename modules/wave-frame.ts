/* Signal. Sweep a variable section along 87 strands and sample their surface
   for the light particles. Cache particle offsets so a paused frame is stable. */

export const steps = 220;
const { sin, cos, PI } = Math;
export type Frame = {
  w: number;
  h: number;
  d: number;
  t: number;
  x: number;
  y: number;
  bend: Float32Array;
};
export function midline(u: number, w: number, t: number, x: number, y: number) {
  const a = (u - 0.5) * (w < 680 ? 5.4 : 7.7),
    sway = t * 0.38;
  return (
    0.55 +
    0.142 * sin(a + 0.53 * sin(sway + 0.7) + 0.39 * x) +
    0.058 * sin(a * 1.81 - sway * 0.72 + 0.16) +
    0.055 * y
  );
}

export function renderer(g: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D) {
  const rows = 87,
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

  return ({ w, h, d, t, x, y, bend }: Frame) => {
    const width = Math.floor(w * d),
      height = Math.floor(h * d);
    if (g.canvas.width !== width || g.canvas.height !== height) {
      g.canvas.width = width;
      g.canvas.height = height;
    }
    g.setTransform(d, 0, 0, d, 0, 0);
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
      const centre = midline(u, w, t, x, y) + bend[i];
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
  };
}

// The same ES module runs as a dedicated worker and supplies the fallback renderer.
if (typeof document === "undefined") {
  let draw: ReturnType<typeof renderer> | undefined;
  self.onmessage = ({ data }: MessageEvent<Frame | { canvas: OffscreenCanvas }>) => {
    if ("canvas" in data) {
      const context = data.canvas.getContext("2d");
      if (!context) {
        throw new Error("Offscreen canvas unavailable");
      }
      draw = renderer(context);
    } else if (draw) {
      draw(data);
      self.postMessage("painted");
    }
  };
}
