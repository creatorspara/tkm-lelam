'use client';

import type { PlayerCardThemeId } from '@/brand/tokens';
import type {
  PlayerCardData,
  PlayerCardStudioCustomization,
} from '@/components/cards/PlayerCard';
import {
  CARD_BACKGROUND_PRESETS,
  THEME_DEFAULT_BACKGROUND,
  THEME_FRAME_COLORS,
  computeOverallRating,
  computeStarRating,
} from '@/lib/cards/card-presets';
import { formatCurrencyINR } from '@/lib/utils';

const CANVAS_W = 768;
const CANVAS_H = 1086;
const SX = CANVAS_W / 240; // 3.2
const SY = CANVAS_H / 340; // 3.1941

function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  pts: Array<[number, number]>,
  fill?: string | CanvasGradient,
  stroke?: string | CanvasGradient,
  lineWidth = 2
) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    if (i === 0) ctx.moveTo(x * SX, y * SY);
    else ctx.lineTo(x * SX, y * SY);
  });
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth * SX;
    ctx.stroke();
  }
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  filled: boolean,
  starColor: string
) {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push([cx + Math.cos(angle) * r, cy + Math.sin(angle) * r]);
  }
  drawPolygon(
    ctx,
    pts,
    filled ? starColor : '#27272A',
    filled ? starColor : '#3F3F46',
    0.45
  );
}

export async function renderPlayerCardToPngBlob(params: {
  player: PlayerCardData;
  theme?: PlayerCardThemeId;
  customization?: PlayerCardStudioCustomization;
}): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined);
  }

  const theme = params.theme ?? 'classic_purple';
  const customization = params.customization ?? {};
  const showFrame = customization.showFrame ?? true;
  const frameColors = THEME_FRAME_COLORS[theme] ?? THEME_FRAME_COLORS.classic_purple;
  const bgPresetId =
    customization.backgroundPreset ?? THEME_DEFAULT_BACKGROUND[theme] ?? 'violet_prism';
  const bgPreset =
    CARD_BACKGROUND_PRESETS[bgPresetId] ?? CARD_BACKGROUND_PRESETS.violet_prism;

  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable.');
  }

  // Round card clip (matching rounded-[14px] at 3.2x -> 42px)
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(0, 0, CANVAS_W, CANVAS_H, 42);
  ctx.clip();

  // ── LAYER 1: Background ───────────────────────────────────────────────────────
  ctx.fillStyle = frameColors.frameOuterBg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  let customBgDrawn = false;
  if (customization.customBackgroundUrl) {
    const bgImg = await loadHtmlImage(customization.customBackgroundUrl);
    if (bgImg) {
      const scale = Math.max(CANVAS_W / bgImg.width, CANVAS_H / bgImg.height);
      const dw = bgImg.width * scale;
      const dh = bgImg.height * scale;
      ctx.drawImage(bgImg, (CANVAS_W - dw) / 2, (CANVAS_H - dh) / 2, dw, dh);
      customBgDrawn = true;
    }
  }

  if (!customBgDrawn) {
    const [c0, c1, c2] = bgPreset.canvasStops;
    const rad = ctx.createRadialGradient(
      CANVAS_W * 0.5,
      CANVAS_H * 0.34,
      20,
      CANVAS_W * 0.5,
      CANVAS_H * 0.42,
      CANVAS_W * 0.85
    );
    rad.addColorStop(0, c0);
    rad.addColorStop(0.45, c1);
    rad.addColorStop(1, c2);
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Subtle geometric stadium/prism texture
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2.4;
    if (bgPreset.pattern === 'stadium' || bgPreset.pattern === 'pitch') {
      ctx.beginPath();
      ctx.ellipse(120 * SX, 168 * SY, 92 * SX, 26 * SY, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(120 * SX, 168 * SY, 14 * SX, 0, Math.PI * 2);
      ctx.stroke();
    } else if (bgPreset.pattern === 'halftone') {
      ctx.fillStyle = `${bgPreset.glowColor}38`;
      for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 10; col++) {
          const r = ((row + col) % 3) + 1.1;
          ctx.beginPath();
          ctx.arc((24 + col * 21) * SX, (28 + row * 24) * SY, r * SX, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      ctx.strokeStyle = `${bgPreset.glowColor}40`;
      for (const [tx, ty] of [
        [0, 0],
        [240, 0],
        [0, 120],
        [240, 120],
        [30, 230],
        [210, 230],
      ]) {
        ctx.beginPath();
        ctx.moveTo(120 * SX, 112 * SY);
        ctx.lineTo(tx * SX, ty * SY);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ── LAYER 2: Player Portraits ────────────────────────────────────────────────
  const winX = showFrame ? 21 * SX : 0;
  const winY = showFrame ? 26 * SY : 0;
  const winW = showFrame ? 198 * SX : CANVAS_W;
  const winH = showFrame ? 184 * SY : CANVAS_H * 0.82;

  const drawPortrait = async (
    url: string,
    opts: {
      scale: number;
      x: number;
      y: number;
      flipX: boolean;
      fit?: 'contain' | 'cover';
      alpha?: number;
    }
  ) => {
    const img = await loadHtmlImage(url);
    if (!img) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(winX, winY, winW, winH);
    ctx.clip();
    ctx.globalAlpha = opts.alpha ?? 1;

    const fitScale =
      opts.fit === 'cover'
        ? Math.max(winW / img.width, winH / img.height)
        : Math.min(winW / img.width, winH / img.height);
    const drawW = img.width * fitScale * opts.scale;
    const drawH = img.height * fitScale * opts.scale;
    const cx = winX + winW / 2 + opts.x * SX;
    const cy =
      opts.fit === 'cover'
        ? winY + drawH / 2 + (winH - drawH) * 0.15 + opts.y * SY
        : winY + winH - drawH / 2 + opts.y * SY;

    ctx.translate(cx, cy);
    if (opts.flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  };

  if (params.player.secondPhotoUrl) {
    await drawPortrait(params.player.secondPhotoUrl, {
      scale: customization.secondImageScale ?? 0.92,
      x: customization.secondImageX ?? -24,
      y: customization.secondImageY ?? 8,
      flipX: Boolean(customization.secondImageFlipX),
      fit: 'contain',
      alpha: 0.78,
    });
  }

  if (params.player.photoUrl) {
    await drawPortrait(params.player.photoUrl, {
      scale: customization.imageScale ?? 1,
      x: customization.imageX ?? 0,
      y: customization.imageY ?? 0,
      flipX: Boolean(customization.imageFlipX),
      fit: customization.imageFit ?? 'contain',
      alpha: 1,
    });
  }

  // ── LAYER 3: Chamfered Frame Overlay ─────────────────────────────────────────
  const ovr = computeOverallRating(params.player.stats, params.player.ovr);
  const starCount =
    typeof params.player.stars === 'number' &&
    params.player.stars >= 1 &&
    params.player.stars <= 5
      ? Math.round(params.player.stars)
      : computeStarRating(ovr);

  const bevelGrad = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
  bevelGrad.addColorStop(0, frameColors.bevelPrimary);
  bevelGrad.addColorStop(0.5, frameColors.bevelSecondary);
  bevelGrad.addColorStop(1, frameColors.bevelPrimary);

  if (showFrame) {
    // Matte obsidian card frame outside portrait cutout using evenodd rule
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, CANVAS_W, CANVAS_H);
    ctx.rect(winX, winY, winW, winH);
    ctx.fillStyle = frameColors.frameOuterBg;
    ctx.globalAlpha = 0.93;
    ctx.fill('evenodd');
    ctx.restore();

    // Inner portrait border + filigree
    ctx.strokeStyle = bevelGrad;
    ctx.lineWidth = 2.2 * SX;
    ctx.strokeRect(winX, winY, winW, winH);

    ctx.save();
    ctx.setLineDash([5 * SX, 3 * SX]);
    ctx.strokeStyle = `${frameColors.filigreeColor}A0`;
    ctx.lineWidth = SX;
    ctx.strokeRect(15 * SX, 20 * SY, 210 * SX, 196 * SY);
    ctx.restore();

    // Top crown crest
    drawPolygon(
      ctx,
      [
        [111, 10],
        [120, 5],
        [129, 10],
        [124, 18],
        [116, 18],
      ],
      frameColors.bevelPrimary
    );

    // Bottom sill circular medallion
    ctx.beginPath();
    ctx.arc(120 * SX, 210 * SY, 11 * SX, 0, Math.PI * 2);
    ctx.fillStyle = frameColors.frameOuterBg;
    ctx.fill();
    ctx.strokeStyle = frameColors.bevelPrimary;
    ctx.lineWidth = 1.4 * SX;
    ctx.stroke();

    // Outer stepped chamfer border
    drawPolygon(
      ctx,
      [
        [8, 2],
        [232, 2],
        [238, 8],
        [238, 110],
        [234, 116],
        [234, 224],
        [238, 230],
        [238, 332],
        [232, 338],
        [8, 338],
        [2, 332],
        [2, 230],
        [6, 224],
        [6, 116],
        [2, 110],
        [2, 8],
      ],
      undefined,
      bevelGrad,
      2.4
    );

    // Vibrant corner accent strips
    drawPolygon(ctx, [[10, 3.5], [62, 3.5], [56, 7], [12, 7]], frameColors.cornerAccent);
    drawPolygon(ctx, [[230, 3.5], [178, 3.5], [184, 7], [228, 7]], frameColors.cornerAccent);
    drawPolygon(ctx, [[3.5, 292], [7, 298], [7, 328], [3.5, 332]], frameColors.cornerAccent);
    drawPolygon(ctx, [[236.5, 292], [233, 298], [233, 328], [236.5, 332]], frameColors.cornerAccent);

    // Architectural divider bars
    ctx.strokeStyle = frameColors.filigreeColor;
    ctx.lineWidth = SX;
    for (const [y1, y2] of [
      [227, 230],
      [282, 285],
    ]) {
      ctx.beginPath();
      ctx.moveTo(28 * SX, y1 * SY);
      ctx.lineTo(212 * SX, y1 * SY);
      ctx.stroke();
      ctx.beginPath();
      ctx.globalAlpha = 0.45;
      ctx.moveTo(34 * SX, y2 * SY);
      ctx.lineTo(206 * SX, y2 * SY);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Bottom stepped pedestal
    drawPolygon(
      ctx,
      [
        [52, 338],
        [66, 300],
        [76, 292],
        [164, 292],
        [174, 300],
        [188, 338],
      ],
      frameColors.pedestalBg,
      bevelGrad,
      2
    );

    // Dual Hexagonal Crests inside Pedestal
    const drawHex = (cx: number, cy: number, strokeCol: string, label: string, txtCol: string) => {
      drawPolygon(
        ctx,
        [
          [cx, cy - 10],
          [cx + 9, cy - 5],
          [cx + 9, cy + 5],
          [cx, cy + 10],
          [cx - 9, cy + 5],
          [cx - 9, cy - 5],
        ],
        frameColors.pedestalBg,
        strokeCol,
        1.9
      );
      ctx.fillStyle = txtCol;
      ctx.font = `800 ${7.5 * SX}px Sora, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx * SX, cy * SY);
    };

    drawHex(103, 310, frameColors.hexPrimary, 'T', frameColors.hexPrimary);
    drawHex(
      137,
      310,
      frameColors.hexSecondary,
      String(params.player.jerseyNumber),
      '#E4E4E7'
    );

    // 5 Gold Stars
    for (let i = 0; i < 5; i++) {
      drawStar(ctx, 92 + i * 14, 329, 4.2, 1.9, i < starCount, frameColors.starColor);
    }
  }

  // ── LAYER 4A: Top-Left OVR + Position ────────────────────────────────────────
  const ratingScale = Math.max(0.5, Math.min(2.2, (customization.ratingSizePct ?? 120) / 120));
  const positionScale = Math.max(0.55, Math.min(1.85, (customization.positionSizePct ?? 100) / 100));

  ctx.save();
  ctx.translate(
    (15.6 + (customization.ratingX ?? 0)) * SX,
    (17 + (customization.ratingY ?? 0)) * SY
  );
  ctx.scale(ratingScale, ratingScale);
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `400 ${34 * SX}px "Black Ops One", Sora, Impact, sans-serif`;
  ctx.fillText(String(ovr), 16 * SX, 0);

  ctx.font = `800 ${13 * positionScale * SX}px Sora, sans-serif`;
  ctx.fillText(String(params.player.position).toUpperCase(), 16 * SX, 32 * SY);
  ctx.restore();

  // ── LAYER 4B: Lower-Portrait Player Nameplate ───────────────────────────────
  const nameSizeCqw = Math.max(
    4.6,
    Math.min(16.5, ((customization.nameSizePct ?? 330) / 400) * 8.6)
  );
  const nameFontPx = (nameSizeCqw / 100) * CANVAS_W;
  const nameFontFamily =
    customization.fontStyle === 'bold'
      ? `800 ${nameFontPx}px Sora, sans-serif`
      : customization.fontStyle === 'sans'
        ? `600 ${nameFontPx}px Sora, system-ui, sans-serif`
        : customization.fontStyle === 'malayalam'
          ? `700 ${nameFontPx}px "Noto Sans Malayalam", Sora, sans-serif`
          : `400 ${nameFontPx}px "Black Ops One", Sora, Impact, sans-serif`;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.95)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = customization.nameColor || '#FFFFFF';
  ctx.font = nameFontFamily;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  const nameBottomY =
    (showFrame ? CANVAS_H * 0.615 : CANVAS_H * 0.9) + (customization.nameY ?? 0) * SY;
  ctx.fillText(
    params.player.fullName.toUpperCase(),
    CANVAS_W / 2 + (customization.nameX ?? 0) * SX,
    nameBottomY,
    CANVAS_W * 0.88
  );
  ctx.restore();

  // ── LAYER 4C: Auction Metadata + Stats Band ──────────────────────────────────
  if (showFrame && !customization.minimalShowcase) {
    ctx.save();
    ctx.textBaseline = 'middle';

    // Row 1: Dept left, Pos/Jersey right
    ctx.font = `700 ${8 * SX}px Sora, sans-serif`;
    ctx.fillStyle = '#D1C4FF';
    ctx.textAlign = 'left';
    ctx.fillText(params.player.department, 32 * SX, 239 * SY);

    ctx.fillStyle = '#E5E7EB';
    ctx.textAlign = 'right';
    ctx.fillText(
      `${params.player.position} · #${params.player.jerseyNumber}`,
      208 * SX,
      239 * SY
    );

    // Row 2: Base Price left, Sold Team or Tournament right
    ctx.fillStyle = '#F5F5F7';
    ctx.textAlign = 'left';
    ctx.font = `700 ${7.8 * SX}px Sora, sans-serif`;
    ctx.fillText(formatCurrencyINR(params.player.basePrice), 32 * SX, 253 * SY);

    ctx.textAlign = 'right';
    if (typeof params.player.soldPrice === 'number' && params.player.soldPrice > 0) {
      ctx.fillStyle = '#27C98A';
      ctx.fillText(
        params.player.soldTeamName ?? formatCurrencyINR(params.player.soldPrice),
        208 * SX,
        253 * SY
      );
    } else {
      ctx.fillStyle = '#9292A3';
      ctx.font = `500 ${7 * SX}px Sora, sans-serif`;
      ctx.fillText(
        params.player.tournamentName ?? params.player.academicYear,
        208 * SX,
        253 * SY
      );
    }

    // Row 3: Compact 4-Stat Strip
    const stats = params.player.stats ?? {};
    const statItems = [
      { label: 'PAC', value: stats.pac },
      { label: 'SHO', value: stats.sho },
      { label: 'DRI', value: stats.dri },
      { label: 'PHY', value: stats.phy },
    ].filter((s) => typeof s.value === 'number');

    if (statItems.length > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(32 * SX, 261 * SY);
      ctx.lineTo(208 * SX, 261 * SY);
      ctx.stroke();

      statItems.forEach((stat, idx) => {
        const colX = (32 + ((idx + 0.5) * 176) / statItems.length) * SX;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#9292A3';
        ctx.font = `600 ${6.4 * SX}px Sora, sans-serif`;
        ctx.fillText(stat.label, colX, 268 * SY);

        ctx.fillStyle = '#F5F5F7';
        ctx.font = `800 ${8.4 * SX}px Sora, sans-serif`;
        ctx.fillText(String(stat.value), colX, 276.5 * SY);
      });
    }
    ctx.restore();
  }

  // ── LAYER 5: Corner Watermark ────────────────────────────────────────────────
  ctx.fillStyle = 'rgba(255, 255, 255, 0.30)';
  ctx.font = `600 ${6.5 * SX}px Sora, sans-serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText('TKM LELAM', 229 * SX, 319 * SY);

  ctx.restore();

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) reject(new Error('Failed to export PNG image.'));
      else resolve(blob);
    }, 'image/png');
  });
}

export async function downloadPlayerCardPng(params: {
  player: PlayerCardData;
  theme?: PlayerCardThemeId;
  customization?: PlayerCardStudioCustomization;
}) {
  const blob = await renderPlayerCardToPngBlob(params);
  const url = URL.createObjectURL(blob);
  const safeName =
    params.player.fullName
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'TKM_PLAYER';
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}_TKM_LELAM_card.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
