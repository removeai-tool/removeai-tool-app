/*
 * Edge refinement: foreground color estimation ("color decontamination").
 *
 * Semi-transparent edge pixels (hair, fur, motion blur) are a mix of the subject and the old
 * background. Keeping their original colors leaves a halo of the old background when the cut-out is
 * placed on a new one. This estimates the true foreground color F of each pixel using the
 * Blur-Fusion method (Forte & Pitié, 2021): I = αF + (1-α)B, solved with two blur passes.
 */

/** Separable box blur with an edge-normalized window (O(N) regardless of radius). */
function boxBlur(src, w, h, r) {
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  const rowSum = new Float64Array(w + 1);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) rowSum[x + 1] = rowSum[x] + src[row + x];
    for (let x = 0; x < w; x++) {
      const a = x - r < 0 ? 0 : x - r;
      const b = x + r >= w ? w - 1 : x + r;
      tmp[row + x] = (rowSum[b + 1] - rowSum[a]) / (b - a + 1);
    }
  }
  const colSum = new Float64Array(h + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) colSum[y + 1] = colSum[y] + tmp[y * w + x];
    for (let y = 0; y < h; y++) {
      const a = y - r < 0 ? 0 : y - r;
      const b = y + r >= h ? h - 1 : y + r;
      out[y * w + x] = (colSum[b + 1] - colSum[a]) / (b - a + 1);
    }
  }
  return out;
}

/** One Blur-Fusion step for a single channel. Returns [F, blurredB]. */
function fuse(I, F, B, alpha, blurredAlpha, w, h, r) {
  const N = w * h;
  const fa = new Float32Array(N);
  const b1a = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    fa[i] = F[i] * alpha[i];
    b1a[i] = B[i] * (1 - alpha[i]);
  }
  const bFA = boxBlur(fa, w, h, r);
  const bB1A = boxBlur(b1a, w, h, r);
  const outF = new Float32Array(N);
  const outB = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = alpha[i];
    const fb = bFA[i] / (blurredAlpha[i] + 1e-5);
    const bb = bB1A[i] / (1 - blurredAlpha[i] + 1e-5);
    let f = fb + a * (I[i] - a * fb - (1 - a) * bb);
    outF[i] = f < 0 ? 0 : f > 1 ? 1 : f;
    outB[i] = bb;
  }
  return [outF, outB];
}

/**
 * Replaces the RGB of semi-transparent pixels in `rgba` (in place) with the estimated foreground
 * color. Fully opaque pixels keep their exact original colors.
 */
export function decontaminate(rgba, alpha8, w, h) {
  const N = w * h;
  let hasSoftEdge = false;
  const alpha = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    alpha[i] = alpha8[i] / 255;
    if (alpha8[i] > 0 && alpha8[i] < 255) hasSoftEdge = true;
  }
  if (!hasSoftEdge) return;

  // Radii scale with image size (the reference values 90/6 are for ~2K images).
  const longSide = Math.max(w, h);
  const r1 = Math.max(8, Math.min(90, Math.round(longSide * 0.044)));
  const r2 = Math.max(2, Math.round(r1 / 15));
  const bA1 = boxBlur(alpha, w, h, r1);
  const bA2 = boxBlur(alpha, w, h, r2);

  for (let c = 0; c < 3; c++) {
    const I = new Float32Array(N);
    for (let i = 0; i < N; i++) I[i] = rgba[i * 4 + c] / 255;
    const [F1, B1] = fuse(I, I, I, alpha, bA1, w, h, r1);
    const [F2] = fuse(I, F1, B1, alpha, bA2, w, h, r2);
    for (let i = 0; i < N; i++) {
      const a = alpha8[i];
      if (a > 0 && a < 255) rgba[i * 4 + c] = Math.round(F2[i] * 255);
    }
  }
}
