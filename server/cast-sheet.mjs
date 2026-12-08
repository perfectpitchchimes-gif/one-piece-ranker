import sharp from 'sharp';

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function fitNameFontSize(name, maxChars = 16) {
  const len = String(name || '').length;
  if (len <= maxChars) return 26;
  if (len <= maxChars + 6) return 21;
  return 17;
}

/**
 * Composites a crisp 1600x900 labeled "TEAM A (ALLIES) vs TEAM B (ALLIES)" visual cast sheet
 * using sharp + SVG labels so Nano Banana 3 and the Vision Director see exact character identities,
 * alliances, full-body outfits/weapons, and relative height scale in one unambiguous diagram.
 */
export async function buildTeamCastSheet({
  leftFighter,
  leftPartner = null,
  rightFighter,
  rightPartner = null,
  leftImg = null,
  leftPartnerImg = null,
  rightImg = null,
  rightPartnerImg = null,
  allowPlaceholder = false
} = {}) {
  if (!leftFighter || !rightFighter) return null;

  const W = 1600;
  const H = 900;

  const leftTeam = [
    { fighter: leftFighter, img: leftImg, role: leftPartner ? 'TEAM A · LEAD' : 'FIGHTER 1 (LEFT)' },
    ...(leftPartner ? [{ fighter: leftPartner, img: leftPartnerImg, role: 'TEAM A · ALLY' }] : [])
  ];
  const rightTeam = [
    { fighter: rightFighter, img: rightImg, role: rightPartner ? 'TEAM B · LEAD' : 'FIGHTER 2 (RIGHT)' },
    ...(rightPartner ? [{ fighter: rightPartner, img: rightPartnerImg, role: 'TEAM B · ALLY' }] : [])
  ];

  const isTeamClash = leftTeam.length > 1 || rightTeam.length > 1;
  const leftHeader = leftTeam.length > 1 ? 'TEAM A — ALLIES (FIGHT TOGETHER ON LEFT)' : 'LEFT SIDE — FIGHTER 1';
  const rightHeader = rightTeam.length > 1 ? 'TEAM B — ALLIES (FIGHT TOGETHER ON RIGHT)' : 'RIGHT SIDE — FIGHTER 2';
  const topTitle = isTeamClash
    ? 'OFFICIAL MATCHUP CAST SHEET — KEEP EVERY FACE, OUTFIT, WEAPON & TEAM ALLIANCE 100% ACCURATE'
    : 'OFFICIAL 1v1 MATCHUP CAST SHEET — LOCK EXACT FACES, OUTFITS, WEAPONS & SCALE';

  // Relative height scaling helper when canon heights are available (subtle, bounded 0.68..1.0)
  const heights = [...leftTeam, ...rightTeam]
    .map(x => Number(x.fighter?.heightCm))
    .filter(h => Number.isFinite(h) && h > 0);
  const maxH = heights.length >= 2 ? Math.max(...heights) : 0;
  const heightScale = (hCm) => {
    if (!maxH || !Number.isFinite(Number(hCm)) || Number(hCm) <= 0) return 1;
    const ratio = Number(hCm) / maxH;
    // Compress extreme giant ratios gently so small characters (e.g. Gaimon 130cm vs Kaido 710cm) stay clearly legible
    return Math.max(0.64, Math.min(1, 0.56 + 0.44 * Math.pow(ratio, 0.45)));
  };

  // Compute card slot rectangles for each team box
  // Left Box: x=24..768 (w=744), Right Box: x=832..1576 (w=744), y=92..874 (h=782)
  const buildSlots = (team, boxX, boxW, accentHex) => {
    const count = team.length;
    const pad = 22;
    const gap = 18;
    const slotW = Math.floor((boxW - pad * 2 - gap * (count - 1)) / count);
    const imgTop = 166;
    const imgMaxH = 566;
    return team.map((entry, idx) => {
      const sx = boxX + pad + idx * (slotW + gap);
      const scale = heightScale(entry.fighter?.heightCm);
      const targetH = Math.round(imgMaxH * scale);
      const targetW = slotW - 16;
      const imgX = sx + 8;
      const imgY = imgTop + (imgMaxH - targetH); // align feet along bottom baseline!
      return {
        ...entry,
        sx,
        slotW,
        imgX,
        imgY,
        targetW,
        targetH,
        accentHex
      };
    });
  };

  const allSlots = [
    ...buildSlots(leftTeam, 24, 744, '#1565c0'),
    ...buildSlots(rightTeam, 832, 744, '#b71c1c')
  ];

  const cardSvgs = allSlots.map(s => {
    const name = String(s.fighter?.name || 'Fighter').slice(0, 32);
    const fs = fitNameFontSize(name, s.slotW < 360 ? 14 : 20);
    const subParts = [s.role];
    if (Number.isFinite(Number(s.fighter?.heightCm)) && Number(s.fighter.heightCm) > 0) {
      subParts.push(`${Math.round(Number(s.fighter.heightCm))} cm`);
    }
    const subText = subParts.join(' · ');
    const cx = Math.round(s.sx + s.slotW / 2);
    return `
      <rect x="${s.sx}" y="156" width="${s.slotW}" height="588" rx="10" fill="#ffffff" stroke="${s.accentHex}" stroke-opacity="0.35" stroke-width="2"/>
      <rect x="${s.sx}" y="752" width="${s.slotW}" height="96" rx="8" fill="#101820" stroke="${s.accentHex}" stroke-width="3"/>
      <text x="${cx}" y="794" text-anchor="middle" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="${fs}" font-weight="800">${escapeXml(name.toUpperCase())}</text>
      <text x="${cx}" y="828" text-anchor="middle" fill="#f3d68e" font-family="Arial, Helvetica, sans-serif" font-size="16" font-weight="700" letter-spacing="1">${escapeXml(subText)}</text>
    `;
  }).join('\n');

  const bgSvg = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
      <rect width="${W}" height="${H}" fill="#f7f5f0"/>
      <rect x="0" y="0" width="${W}" height="68" fill="#0d2533"/>
      <text x="${W / 2}" y="43" text-anchor="middle" fill="#f6d98f" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="800" letter-spacing="1.2">${escapeXml(topTitle)}</text>

      <!-- Left Team A Container -->
      <rect x="24" y="88" width="744" height="784" rx="14" fill="#edf4fc" stroke="#1565c0" stroke-width="5"/>
      <rect x="24" y="88" width="744" height="50" rx="12" fill="#1565c0"/>
      <text x="396" y="121" text-anchor="middle" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="800" letter-spacing="1">${escapeXml(leftHeader)}</text>

      <!-- Right Team B Container -->
      <rect x="832" y="88" width="744" height="784" rx="14" fill="#fdf0f0" stroke="#b71c1c" stroke-width="5"/>
      <rect x="832" y="88" width="744" height="50" rx="12" fill="#b71c1c"/>
      <text x="1204" y="121" text-anchor="middle" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="800" letter-spacing="1">${escapeXml(rightHeader)}</text>

      ${cardSvgs}

      <!-- Center VS Divider -->
      <line x1="800" y1="88" x2="800" y2="872" stroke="#1c2630" stroke-width="3" stroke-dasharray="10,8"/>
      <circle cx="800" cy="480" r="46" fill="#a52016" stroke="#f6d98f" stroke-width="5"/>
      <text x="800" y="494" text-anchor="middle" fill="#fff6dc" font-family="Arial, Helvetica, sans-serif" font-size="34" font-weight="900">VS</text>
    </svg>
  `);

  const composites = [];
  for (const s of allSlots) {
    if (!s.img?.buffer || s.img.buffer.length < 64) continue;
    try {
      const resized = await sharp(s.img.buffer)
        .resize(s.targetW, s.targetH, {
          fit: 'contain',
          position: 'south',
          background: { r: 255, g: 255, b: 255, alpha: 0 }
        })
        .png()
        .toBuffer();
      composites.push({ input: resized, left: s.imgX, top: s.imgY });
    } catch {
      // Skip invalid/mock buffers gracefully
    }
  }

  if (!composites.length && !allowPlaceholder) return null;

  try {
    const outBuf = await sharp(bgSvg)
      .composite(composites)
      .jpeg({ quality: 90 })
      .toBuffer();
    return { buffer: outBuf, mimeType: 'image/jpeg', width: W, height: H };
  } catch {
    return null;
  }
}
