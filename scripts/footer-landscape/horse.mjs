// The galloping horse of the footer's landscape, made from the animation in
// src/assets/landscape/horse.gif.
//
// The animation shows each pose twice; its distinct poses, cut to the box the horse fills, become a
// strip of frames for a mask, the page steps through once per stride. Only what lies on or beside
// the silhouette is kept, which drops the breath at the nose and stray specks. Its hard edges are
// smoothed (drawn four times larger, blurred, sharpened again and brought back down) and its
// dithered hair becomes soft half tones.
import sharp from 'sharp';

/** How far the ground moves under the horse from one pose to the next, in the animation's pixels,
    measured from its planted hooves. */
export const POSE_STRIDE = 77.5;

/**
 * The poses of the gallop as a strip, from the pose `first`: an image (WebP, the silhouette as
 * alpha), the size of each frame in pixels, where the ground is in it, and how long each pose shows.
 */
export async function strip(file, { first = 0 } = {}) {
  const meta = await sharp(file, { animated: true }).metadata();
  const [width, height, pages] = [meta.width, meta.pageHeight, meta.pages];
  const { data } = await sharp(file, { animated: true })
    .flatten({ background: '#ffffff' })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const page = (k) => data.subarray(k * width * height, (k + 1) * width * height);

  // The distinct poses: each page that differs from the one before by more than a few specks.
  const differ = (a, b) => a.reduce((n, v, i) => n + (Math.abs(v - b[i]) > 40 ? 1 : 0), 0);
  let poses = [];
  for (let k = 0; k < pages; k++) if (!poses.length || differ(page(k), page(poses[poses.length - 1])) > 50) poses.push(k);
  poses = [...poses.slice(first), ...poses.slice(0, first)];

  // The box the horse fills in every pose; the left edge carries a stray pixel, so it's skipped.
  let [x0, y0, x1, y1] = [width, height, 0, 0];
  for (const k of poses) {
    const px = page(k);
    for (let y = 0; y < height; y++)
      for (let x = 5; x < width; x++)
        if (px[y * width + x] < 128) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  }
  const ground = y1 + 1 - (y0 - 4);
  [x0, y0, x1, y1] = [x0 - 4, y0 - 4, x1 + 4, y1 + 2];
  const [w, h] = [x1 - x0 + 1, y1 - y0 + 1];

  // Four times larger, blurred by half a pixel, then a soft threshold that keeps half tones.
  const S = 4;
  const curve = Buffer.alloc(256);
  for (let i = 0; i < 256; i++) {
    const t = Math.max(0, Math.min(1, (i / 255 - 0.2) / 0.6));
    curve[i] = Math.round(255 * t * t * (3 - 2 * t));
  }
  const frames = [];
  for (const k of poses) {
    const px = page(k);
    const ink = Buffer.alloc(w * h);
    const solid = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        ink[y * w + x] = 255 - px[(y + y0) * width + x + x0];
        solid[y * w + x] = ink[y * w + x] > 127 ? 1 : 0;
      }
    // Only what is within two pixels of the silhouette.
    const kept = Buffer.alloc(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let near = false;
        for (let dy = -2; dy <= 2 && !near; dy++)
          for (let dx = -2; dx <= 2 && !near; dx++)
            near = solid[Math.min(h - 1, Math.max(0, y + dy)) * w + Math.min(w - 1, Math.max(0, x + dx))] === 1;
        kept[y * w + x] = near ? ink[y * w + x] : 0;
      }
    const big = await sharp(kept, { raw: { width: w, height: h, channels: 1 } })
      .resize(w * S, h * S, { kernel: 'lanczos3' })
      .blur(0.6 * S)
      .toColourspace('b-w')
      .raw()
      .toBuffer();
    for (let i = 0; i < big.length; i++) big[i] = curve[big[i]];
    frames.push(
      await sharp(big, { raw: { width: w * S, height: h * S, channels: 1 } })
        .resize(w, h, { kernel: 'lanczos3' })
        .toColourspace('b-w')
        .raw()
        .toBuffer(),
    );
  }

  // Side by side, black with the silhouette as alpha in 32 steps, which compresses well.
  const n = frames.length;
  const rgba = Buffer.alloc(w * n * h * 4);
  frames.forEach((alpha, f) => {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        rgba[(y * w * n + f * w + x) * 4 + 3] = Math.round(Math.round((alpha[y * w + x] / 255) * 31) * (255 / 31));
  });
  const image = await sharp(rgba, { raw: { width: w * n, height: h, channels: 4 } })
    .webp({ lossless: true, effort: 6 })
    .toBuffer();
  return { image, frames: n, size: [w, h], ground, seconds: ((meta.delay?.[0] ?? 40) / 1000) * (pages / n) };
}
