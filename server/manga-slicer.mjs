import sharp from 'sharp';

/**
 * Automatically slices a vertical stacked multi-spread 4K manga sheet (e.g., 9:16 3060x5440
 * containing 3 double-page spreads separated by pure #FFFFFF horizontal gutters at ~33.3% & ~66.7%)
 * into standalone double-page spread JPEGs.
 *
 * Returns `{ sliced: true, width, height, cutYs, spreads: [...] }` when clean horizontal gutters
 * are found for all `expectedSpreads - 1` seams, or `{ sliced: false, reason, spreads: [] }`
 * so the caller can safely fall back to showing the uncut vertical scroll.
 */
export async function sliceVerticalMultiSpread(
  buffer,
  { expectedSpreads = 3, quality = 90, style = 'chapter6', styleLabel = 'Full 6-Page Chapter', imageSize = '4K', interactionId = null } = {}
) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 256 || expectedSpreads < 2) {
    return { sliced: false, reason: 'invalid_input', spreads: [] };
  }

  let meta;
  try {
    meta = await sharp(buffer).metadata();
  } catch {
    return { sliced: false, reason: 'unreadable_image', spreads: [] };
  }

  const width = Number(meta?.width) || 0;
  const height = Number(meta?.height) || 0;
  if (width < 400 || height < 600) {
    return { sliced: false, reason: 'too_small', spreads: [] };
  }

  // Downscale width only for ultra-fast row-by-row luminance scanning while keeping 1:1 exact Y coordinates.
  const scanW = Math.min(768, width);
  const { data: gray } = await sharp(buffer)
    .resize(scanW, height, { fit: 'fill', kernel: 'nearest' })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const xStart = Math.max(0, Math.floor(scanW * 0.04));
  const xEnd = Math.min(scanW, Math.ceil(scanW * 0.96));
  const interiorLen = Math.max(1, xEnd - xStart);

  // Compute fraction of near-white (>= 240) pixels on every horizontal row.
  const rowWhiteRatio = new Float32Array(height);
  for (let y = 0; y < height; y++) {
    const rowOff = y * scanW;
    let whiteCount = 0;
    for (let x = xStart; x < xEnd; x++) {
      if (gray[rowOff + x] >= 240) whiteCount++;
    }
    rowWhiteRatio[y] = whiteCount / interiorLen;
  }

  const cutYs = [];
  const searchRadius = Math.floor(height * 0.11);

  for (let k = 1; k < expectedSpreads; k++) {
    const idealY = Math.round((height * k) / expectedSpreads);
    const minY = Math.max(16, idealY - searchRadius);
    const maxY = Math.min(height - 16, idealY + searchRadius);

    // Tier 1: Find contiguous pure-white bands (>= 98% white pixels) of height >= 6px
    const bands = [];
    let bandStart = -1;
    for (let y = minY; y <= maxY; y++) {
      if (rowWhiteRatio[y] >= 0.98) {
        if (bandStart === -1) bandStart = y;
      } else if (bandStart !== -1) {
        const len = y - bandStart;
        if (len >= 6) {
          const mid = Math.round((bandStart + y - 1) / 2);
          bands.push({ start: bandStart, end: y - 1, len, mid, dist: Math.abs(mid - idealY) });
        }
        bandStart = -1;
      }
    }
    if (bandStart !== -1) {
      const len = maxY - bandStart + 1;
      if (len >= 6) {
        const mid = Math.round((bandStart + maxY) / 2);
        bands.push({ start: bandStart, end: maxY, len, mid, dist: Math.abs(mid - idealY) });
      }
    }

    let chosenY = null;
    if (bands.length > 0) {
      // Score prefers thick clean bands near the ideal seam
      bands.sort((a, b) => {
        const scoreA = a.len * 3 - a.dist * 0.25;
        const scoreB = b.len * 3 - b.dist * 0.25;
        return scoreB - scoreA;
      });
      chosenY = bands[0].mid;
    } else {
      // Tier 2: Minor SFX tip touching a gutter — pick cleanest row >= 92% white closest to idealY
      let bestScore = -Infinity;
      for (let y = minY; y <= maxY; y++) {
        const r = rowWhiteRatio[y];
        if (r >= 0.92) {
          const score = r * 1000 - Math.abs(y - idealY) * 0.3;
          if (score > bestScore) {
            bestScore = score;
            chosenY = y;
          }
        }
      }
    }

    if (chosenY === null) {
      return { sliced: false, reason: `no_clean_gutter_at_seam_${k}`, spreads: [] };
    }
    cutYs.push(chosenY);
  }

  // Build slice ranges & extract each standalone double-page spread
  const bounds = [0, ...cutYs, height];
  const spreads = [];
  for (let i = 0; i < expectedSpreads; i++) {
    const top = bounds[i];
    const sliceH = bounds[i + 1] - top;
    if (sliceH < 120) {
      return { sliced: false, reason: `slice_${i}_too_short`, spreads: [] };
    }
    const outBuf = await sharp(buffer)
      .extract({ left: 0, top, width, height: sliceH })
      .jpeg({ quality })
      .toBuffer();
    const pageRange = `Pages ${i * 2 + 1}–${i * 2 + 2}`;
    spreads.push({
      pageIndex: i,
      pageRange,
      style,
      styleLabel: `${pageRange} · ${styleLabel}`,
      imageSize,
      interactionId,
      width,
      height: sliceH,
      mimeType: 'image/jpeg',
      dataUrl: `data:image/jpeg;base64,${outBuf.toString('base64')}`
    });
  }

  return {
    sliced: true,
    width,
    height,
    cutYs,
    spreads
  };
}
