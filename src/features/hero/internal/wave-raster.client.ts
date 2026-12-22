// All strands share a horizontal gradient. Accumulate light down each column
// before writing pixels, instead of asking Canvas to blend thousands of paths.
export function raster(width: number, height: number, scale: number, rows: number, steps: number) {
  const image = new ImageData(width, height);
  const pixels = image.data;
  const stride = steps + 1;
  const light = new Float32Array(height + 2);
  const alpha = Float32Array.from({ length: rows }, (_, j) => {
    const edge = (2 * j) / (rows - 1) - 1;
    return 0.21 + 0.37 * edge * edge + 0.095 * Math.cos(j * 1.8);
  });
  const stops = [0, 0.23, 0.37, 0.65, 1];
  const green = [87, 190, 241, 99, 67];
  const blue = [23, 117, 217, 25, 0];
  const colors = new Float32Array(width * 3);
  const inset = width > 1780 * scale ? 0.15 : 0.055;
  const span = Math.min(width, 1780 * scale);
  const start = (width - span) / 2;
  for (let x = 0, i = 0; x < width; x++) {
    const u = (x + 0.5) / width;
    if (u > stops[i + 1]) {
      i++;
    }
    const t = (u - stops[i]) / (stops[i + 1] - stops[i]);
    colors[3 * x] = green[i] + t * (green[i + 1] - green[i]);
    colors[3 * x + 1] = blue[i] + t * (blue[i + 1] - blue[i]);
    colors[3 * x + 2] =
      255 * Math.min(1, (x + 0.5 - start) / (inset * span), (width - x - 0.5 - start) / (inset * span));
  }

  // The two ends of a stroke add and subtract the same light. Split
  // fractional endpoints across adjacent pixels for antialiasing.
  function edge(y: number, value: number) {
    const top = Math.min(height, Math.max(0, y));
    const i = Math.floor(top);
    const tail = value * (top - i);
    light[i] += value - tail;
    light[i + 1] += tail;
  }
  const thickness = (width < 680 * scale ? 0.77 : 1.02) * scale;
  const slopes = new Float32Array(rows);
  const radii = new Float32Array(rows);

  // The horizontal coordinates and ink never change at a given size.
  let seed = 9774;
  const random = () => (seed = (Math.imul(1_664_525, seed) + 1_013_904_223) >>> 0) / 4_294_967_296;
  const count = width < 680 * scale ? 4350 : 11_200;
  function particle(j: number) {
    const u = random(),
      row = Math.floor(random() * rows);
    const x = start + u * span;
    const col = 3 * Math.floor(x);
    const at = Math.floor(u * steps);
    const bright = j % 6 === 0;
    return {
      x,
      q: row * stride + at,
      f: u * steps - at,
      dy: height * (random() + random() + random() - 1.5) * (0.006 + 0.117 * random() ** 4),
      size: scale * (0.45 + random() ** 3 * 1.38),
      opacity: (bright ? 0.9 : 0.56) * (0.28 + 0.72 * Math.sin((Math.PI * at) / steps)) * colors[col + 2],
      green: bright ? 239 : colors[col],
      blue: bright ? 213 : colors[col + 1],
    };
  }
  const dust: Array<ReturnType<typeof particle>> = [];

  function* particles(ys: Float32Array) {
    // Integrate subpixel coverage of the tiny squares in the same buffer.
    // Build the deterministic particle cache in the same interruptible
    // batches as the first frame, never as one synchronous resize task.
    for (let index = 0; index < count; index++) {
      if (index % 512 === 0) {
        yield;
      }
      const p = (dust[index] ??= particle(index));
      const top = (ys[p.q] + (ys[p.q + 1] - ys[p.q]) * p.f) * scale + p.dy;
      const right = Math.min(width, p.x + p.size),
        bottom = Math.min(height, top + p.size);
      for (let y = Math.max(0, Math.floor(top)); y < bottom; y++) {
        const opacity = p.opacity * (Math.min(y + 1, bottom) - Math.max(y, top));
        for (let x = Math.floor(p.x); x < right; x++) {
          const ink = opacity * (Math.min(x + 1, right) - Math.max(x, p.x));
          const k = 4 * (y * width + x);
          const prev = pixels[k + 3];
          const sum = Math.min(255, prev + ink);
          if (sum > 0) {
            pixels[k] = 255;
            pixels[k + 1] = (pixels[k + 1] * prev + p.green * ink) / sum;
            pixels[k + 2] = (pixels[k + 2] * prev + p.blue * ink) / sum;
            pixels[k + 3] = sum;
          }
        }
      }
    }
  }

  return function* paint(ys: Float32Array) {
    pixels.fill(0);
    let prev = -1;
    for (let x = Math.ceil(start); x < width - start; x++) {
      if (x % 64 === 0) {
        yield;
      }
      const at = ((x + 0.5 - start) * steps) / span;
      const i = Math.min(steps - 1, Math.floor(at));
      const f = at - i;
      let lo = height,
        hi = 0;
      for (let j = 0; j < rows; j++) {
        const q = j * stride + i;
        if (prev !== i) {
          const delta = (ys[q + 1] - ys[q]) * scale;
          slopes[j] = delta;
          radii[j] = 0.5 * Math.sqrt(1 + ((delta * steps) / span) ** 2);
        }
        const y = ys[q] * scale + slopes[j] * f;
        const r = radii[j] * thickness;
        edge(y - r, alpha[j]);
        edge(y + r, -alpha[j]);
        const halo = j % 4 === 0 ? radii[j] * 14 * scale : r;
        if (j % 4 === 0) {
          edge(y - halo, 0.024);
          edge(y + halo, -0.024);
        }
        lo = Math.min(lo, y - halo);
        hi = Math.max(hi, y + halo);
      }
      prev = i;
      const g = colors[3 * x],
        b = colors[3 * x + 1],
        fade = colors[3 * x + 2];
      const bottom = Math.min(height, Math.ceil(hi) + 1);
      let level = 0;
      for (let y = Math.max(0, Math.floor(lo)); y < bottom; y++) {
        level += light[y];
        light[y] = 0;
        if (level < 0.001) {
          continue;
        }
        const k = 4 * (y * width + x);
        const gain = Math.max(1, level);
        pixels[k] = 255;
        pixels[k + 1] = g * gain;
        pixels[k + 2] = b * gain;
        pixels[k + 3] = fade * Math.min(1, level);
      }
    }
    yield* particles(ys);
    return image;
  };
}
