/*
 * Edge refinement: foreground color estimation ("color decontamination").
 *
 * Semi-transparent edge pixels (hair, fur, motion blur) are a mix of the subject and the old
 * background. Keeping their original colors leaves a halo of the old background when the cut-out is
 * placed on a new one. This estimates the true foreground color F of each pixel using the
 * Blur-Fusion method (Forte & Pitié, 2021): I = αF + (1-α)B, solved with two blur passes.
 *
 * Memory: all work happens in a fixed set of reused buffers (about 36 bytes per pixel), so it runs
 * on small servers (512 MB) without piling up garbage between steps.
 */

/** Separable box blur with an edge-normalized window (O(N) regardless of radius). Writes into `out`. */
function boxBlur(src, out, tmp, lineSum, w, h, r) {
  for (let y = 0; y < h; y++) {
    const row = y * w;
    lineSum[0] = 0;
    for (let x = 0; x < w; x++) lineSum[x + 1] = lineSum[x] + src[row + x];
    for (let x = 0; x < w; x++) {
      const a = x - r < 0 ? 0 : x - r;
      const b = x + r >= w ? w - 1 : x + r;
      tmp[row + x] = (lineSum[b + 1] - lineSum[a]) / (b - a + 1);
    }
  }
  for (let x = 0; x < w; x++) {
    lineSum[0] = 0;
    for (let y = 0; y < h; y++) lineSum[y + 1] = lineSum[y] + tmp[y * w + x];
    for (let y = 0; y < h; y++) {
      const a = y - r < 0 ? 0 : y - r;
      const b = y + r >= h ? h - 1 : y + r;
      out[y * w + x] = (lineSum[b + 1] - lineSum[a]) / (b - a + 1);
    }
  }
  return out;
}

/**
 * One Blur-Fusion step for a single channel. Reads I, F, B; writes the new F into `outF` and the
 * blurred background into `outB` (either may be the same array as F or B).
 */
function fuse(I, F, B, alpha, blurredAlpha, outF, outB, s, w, h, r) {
  const N = w * h;
  const { fa, b1a, bFA, bB1A, tmp, lineSum } = s;
  for (let i = 0; i < N; i++) {
    fa[i] = F[i] * alpha[i];
    b1a[i] = B[i] * (1 - alpha[i]);
  }
  boxBlur(fa, bFA, tmp, lineSum, w, h, r);
  boxBlur(b1a, bB1A, tmp, lineSum, w, h, r);
  for (let i = 0; i < N; i++) {
    const a = alpha[i];
    const fb = bFA[i] / (blurredAlpha[i] + 1e-5);
    const bb = bB1A[i] / (1 - blurredAlpha[i] + 1e-5);
    const f = fb + a * (I[i] - a * fb - (1 - a) * bb);
    outF[i] = f < 0 ? 0 : f > 1 ? 1 : f;
    if (outB) outB[i] = bb;
  }
}

/**
 * Replaces the RGB of semi-transparent pixels in `rgba` (in place) with the estimated foreground
 * color. Fully opaque pixels keep their exact original colors.
 */
export function decontaminate(rgba, alpha8, w, h) {
  const N = w * h;
  let hasSoftEdge = false;
  for (let i = 0; i < N; i++) {
    if (alpha8[i] > 0 && alpha8[i] < 255) {
      hasSoftEdge = true;
      break;
    }
  }
  if (!hasSoftEdge) return;

  const alpha = new Float32Array(N);
  for (let i = 0; i < N; i++) alpha[i] = alpha8[i] / 255;

  const s = {
    fa: new Float32Array(N),
    b1a: new Float32Array(N),
    bFA: new Float32Array(N),
    bB1A: new Float32Array(N),
    tmp: new Float32Array(N),
    lineSum: new Float64Array(Math.max(w, h) + 1),
  };

  // Radii scale with image size (the reference values 90/6 are for ~2K images).
  const longSide = Math.max(w, h);
  const r1 = Math.max(8, Math.min(90, Math.round(longSide * 0.044)));
  const r2 = Math.max(2, Math.round(r1 / 15));
  const bA1 = boxBlur(alpha, new Float32Array(N), s.tmp, s.lineSum, w, h, r1);
  const bA2 = boxBlur(alpha, new Float32Array(N), s.tmp, s.lineSum, w, h, r2);

  const I = new Float32Array(N);
  const F = new Float32Array(N);
  const B = new Float32Array(N);
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < N; i++) I[i] = rgba[i * 4 + c] / 255;
    fuse(I, I, I, alpha, bA1, F, B, s, w, h, r1); // F1, B1
    fuse(I, F, B, alpha, bA2, F, null, s, w, h, r2); // F2 (in place over F1)
    for (let i = 0; i < N; i++) {
      const a = alpha8[i];
      if (a > 0 && a < 255) rgba[i * 4 + c] = Math.round(F[i] * 255);
    }
  }
}
