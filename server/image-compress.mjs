import sharp from 'sharp';

const DATA_URL_RE = /^data:(image\/(?:png|webp|jpeg));base64,([A-Za-z0-9+/=]+)$/;

/**
 * Compresses a base64 image dataUrl into crisp WebP using sharp.
 * - Opaque battle spreads: WebP quality 82 (6x–12x smaller than raw PNG, sharp manga ink/text)
 * - Transparent cutouts / emblems (preserveAlpha=true): WebP quality 86 + alphaQuality 95
 * - Fails safely: returns original dataUrl untouched if input is tiny/mock/invalid or already smaller.
 */
export async function compressImageDataUrl(
  dataUrl,
  { preserveAlpha = false, quality = preserveAlpha ? 86 : 80, maxEdge = preserveAlpha ? 1024 : 2400, minBytesToCompress = 24000 } = {}
) {
  if (typeof dataUrl !== 'string') return { dataUrl, mimeType: null, compressed: false };
  const match = dataUrl.match(DATA_URL_RE);
  if (!match) return { dataUrl, mimeType: null, compressed: false };

  const origMime = match[1];
  const rawBuf = Buffer.from(match[2], 'base64');
  if (rawBuf.length < minBytesToCompress) {
    return { dataUrl, mimeType: origMime, compressed: false, beforeBytes: rawBuf.length, afterBytes: rawBuf.length };
  }

  // Already compact WebP — skip re-encoding unless oversized
  if (origMime === 'image/webp' && rawBuf.length < 450_000) {
    return { dataUrl, mimeType: origMime, compressed: false, beforeBytes: rawBuf.length, afterBytes: rawBuf.length };
  }

  try {
    const meta = await sharp(rawBuf).metadata();
    let pipeline = sharp(rawBuf);
    if (maxEdge && ((meta.width && meta.width > maxEdge) || (meta.height && meta.height > maxEdge))) {
      pipeline = pipeline.resize({ width: maxEdge, height: maxEdge, fit: 'inside', withoutEnlargement: true });
    }
    const outBuf = await pipeline
      .webp(preserveAlpha ? { quality, alphaQuality: 95, effort: 4 } : { quality, effort: 4 })
      .toBuffer();

    if (outBuf.length < rawBuf.length) {
      const nextUrl = `data:image/webp;base64,${outBuf.toString('base64')}`;
      return {
        dataUrl: nextUrl,
        mimeType: 'image/webp',
        buffer: outBuf,
        compressed: true,
        beforeBytes: rawBuf.length,
        afterBytes: outBuf.length
      };
    }
    return { dataUrl, mimeType: origMime, buffer: rawBuf, compressed: false, beforeBytes: rawBuf.length, afterBytes: rawBuf.length };
  } catch {
    return { dataUrl, mimeType: origMime, compressed: false, beforeBytes: rawBuf.length, afterBytes: rawBuf.length };
  }
}

export async function compressImageBuffer(
  buffer,
  mimeType = 'image/png',
  opts = {}
) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return { buffer, mimeType, compressed: false };
  }
  const dataUrl = `data:${mimeType};base64,${buffer.toString('base64')}`;
  const res = await compressImageDataUrl(dataUrl, opts);
  return {
    buffer: res.buffer || buffer,
    mimeType: res.mimeType || mimeType,
    dataUrl: res.dataUrl,
    compressed: res.compressed,
    beforeBytes: res.beforeBytes,
    afterBytes: res.afterBytes
  };
}
