export interface SignaturePixels {
  pixels: Uint8ClampedArray;
  width: number;
  height: number;
}
interface Component {
  id: number;
  area: number;
  color: number;
  contrast: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}
function cropAlpha(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
): SignaturePixels {
  let left = width,
    top = height,
    right = -1,
    bottom = -1;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (pixels[(y * width + x) * 4 + 3] > 12) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
  if (right < left)
    throw new Error(
      "No clear signature found. Crop closer to the handwriting or use a sharper photo with dark ink.",
    );
  const padding = Math.max(
    6,
    Math.round(Math.max(right - left, bottom - top) * 0.025),
  );
  // Padding is transparent even when the original ink touches the photo edge.
  const w = right - left + 1 + padding * 2,
    h = bottom - top + 1 + padding * 2,
    result = new Uint8ClampedArray(w * h * 4);
  for (let y = top; y <= bottom; y++) {
    const from = (y * width + left) * 4;
    result.set(
      pixels.subarray(from, from + (right - left + 1) * 4),
      ((y - top + padding) * w + padding) * 4,
    );
  }
  return { pixels: result, width: w, height: h };
}
export function extractSignature(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  removeBackground = true,
): SignaturePixels {
  if (width < 1 || height < 1 || pixels.length !== width * height * 4)
    throw new Error("Invalid signature image.");
  const count = width * height;
  let edges = 0,
    transparentEdges = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        edges++;
        if (pixels[(y * width + x) * 4 + 3] < 220) transparentEdges++;
      }
  if (!removeBackground || transparentEdges / Math.max(1, edges) > 0.5)
    return cropAlpha(pixels, width, height);
  const stride = width + 1,
    integral = new Float64Array(stride * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      row +=
        0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
      integral[(y + 1) * stride + x + 1] = integral[y * stride + x + 1] + row;
    }
  }
  const alpha = new Uint8Array(count),
    colored = new Uint8Array(count),
    contrast = new Float32Array(count);
  const radius = Math.max(8, Math.round(Math.min(width, height) * 0.04));
  const smooth = (value: number, low: number, high: number) => {
    const t = Math.max(0, Math.min(1, (value - low) / (high - low)));
    return t * t * (3 - 2 * t);
  };
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const p = y * width + x,
        i = p * 4,
        r = pixels[i],
        g = pixels[i + 1],
        b = pixels[i + 2];
      const x0 = Math.max(0, x - radius),
        x1 = Math.min(width, x + radius + 1),
        y0 = Math.max(0, y - radius),
        y1 = Math.min(height, y + radius + 1);
      const paper =
        (integral[y1 * stride + x1] -
          integral[y0 * stride + x1] -
          integral[y1 * stride + x0] +
          integral[y0 * stride + x0]) /
        ((x1 - x0) * (y1 - y0));
      const dark = paper - (0.2126 * r + 0.7152 * g + 0.0722 * b);
      // Neutral warm/gray paper and gradual shadows are not colored ink.
      const blue = b - Math.max(r, g),
        red = r - Math.max(g, b),
        green = g - Math.max(r, b);
      const colorStrength = Math.max(
        blue,
        red > Math.max(25, r * 0.2) ? red : 0,
        green > Math.max(25, g * 0.2) ? green : 0,
      );
      const ink = Math.max(
        smooth(dark, 10, 43),
        smooth(colorStrength, 9, 34) * (dark > 3 ? 1 : 0.4),
      );
      alpha[p] = Math.round(pixels[i + 3] * ink);
      colored[p] = colorStrength > 17 ? 1 : 0;
      contrast[p] = Math.max(0, dark);
    }
  const labels = new Int32Array(count),
    queue = new Int32Array(count),
    components: Component[] = [];
  for (let start = 0; start < count; start++) {
    if (labels[start] || alpha[start] < 28) continue;
    const id = components.length + 1;
    let head = 0,
      tail = 1;
    queue[0] = start;
    labels[start] = id;
    const component: Component = {
      id,
      area: 0,
      color: 0,
      contrast: 0,
      left: width,
      right: 0,
      top: height,
      bottom: 0,
    };
    while (head < tail) {
      const p = queue[head++],
        x = p % width,
        y = Math.floor(p / width);
      component.area++;
      component.color += colored[p];
      component.contrast += contrast[p];
      component.left = Math.min(component.left, x);
      component.right = Math.max(component.right, x);
      component.top = Math.min(component.top, y);
      component.bottom = Math.max(component.bottom, y);
      for (let yy = Math.max(0, y - 1); yy <= Math.min(height - 1, y + 1); yy++)
        for (
          let xx = Math.max(0, x - 1);
          xx <= Math.min(width - 1, x + 1);
          xx++
        ) {
          const n = yy * width + xx;
          if (!labels[n] && alpha[n] >= 28) {
            labels[n] = id;
            queue[tail++] = n;
          }
        }
    }
    components.push(component);
  }
  const candidates = components.filter(
    (c) =>
      c.area >= 4 &&
      !(
        c.bottom - c.top > height * 0.6 &&
        c.right - c.left < Math.max(6, width * 0.025) &&
        c.color / c.area < 0.05
      ),
  );
  if (!candidates.length)
    throw new Error(
      "No clear signature found. Crop closer to the handwriting or use a sharper photo with dark ink.",
    );
  const score = (c: Component) => {
    const border =
      c.left <= 1 ||
      c.top <= 1 ||
      c.right >= width - 2 ||
      c.bottom >= height - 2;
    return (
      c.area *
      (1 + Math.min(4, (c.color / c.area) * 8)) *
      Math.min(2, c.contrast / c.area / 30) *
      (border ? 0.15 : 1)
    );
  };
  candidates.sort((a, b) => score(b) - score(a));
  const anchor = candidates[0];
  const accepted = new Set([anchor.id]);
  let box = { ...anchor };
  let changed = true;
  while (changed) {
    changed = false;
    for (const c of candidates) {
      if (accepted.has(c.id) || c.area < Math.max(3, anchor.area * 0.0007))
        continue;
      const gapX = Math.max(0, box.left - c.right, c.left - box.right),
        gapY = Math.max(0, box.top - c.bottom, c.top - box.bottom);
      const h = Math.max(box.bottom - box.top, c.bottom - c.top, 12);
      if (gapX <= Math.max(18, h * 0.65) && gapY <= Math.max(14, h * 0.45)) {
        accepted.add(c.id);
        box = {
          ...box,
          left: Math.min(box.left, c.left),
          right: Math.max(box.right, c.right),
          top: Math.min(box.top, c.top),
          bottom: Math.max(box.bottom, c.bottom),
        };
        changed = true;
      }
    }
  }
  const result = new Uint8ClampedArray(pixels.length);
  for (let p = 0; p < count; p++)
    if (accepted.has(labels[p])) {
      const i = p * 4;
      result[i] = pixels[i];
      result[i + 1] = pixels[i + 1];
      result[i + 2] = pixels[i + 2];
      result[i + 3] = alpha[p];
    }
  return cropAlpha(result, width, height);
}
