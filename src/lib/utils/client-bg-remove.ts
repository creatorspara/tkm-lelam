'use client';

type ImageSegmenterInstance = import('@mediapipe/tasks-vision').ImageSegmenter;

let segmenterPromise: Promise<ImageSegmenterInstance> | null = null;

const MEDIAPIPE_WASM_ROOT =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm';
const SELFIE_SEGMENTER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';

async function getOrCreateSegmenter(): Promise<ImageSegmenterInstance> {
  if (segmenterPromise) return segmenterPromise;

  segmenterPromise = (async () => {
    const vision = await import('@mediapipe/tasks-vision');
    const fileset = await vision.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_ROOT);

    const createWithDelegate = async (delegate: 'GPU' | 'CPU') =>
      vision.ImageSegmenter.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath: SELFIE_SEGMENTER_MODEL_URL,
          delegate,
        },
        runningMode: 'IMAGE',
        outputCategoryMask: false,
        outputConfidenceMasks: true,
      });

    try {
      return await createWithDelegate('GPU');
    } catch {
      return await createWithDelegate('CPU');
    }
  })().catch((err) => {
    segmenterPromise = null;
    throw err;
  });

  return segmenterPromise;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function decodeImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function trimTransparentCanvas(
  source: HTMLCanvasElement,
  marginRatio = 0.02
): HTMLCanvasElement {
  const ctx = source.getContext('2d');
  if (!ctx) return source;
  const { width, height } = source;
  const { data } = ctx.getImageData(0, 0, width, height);

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 18) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return source;

  const padX = Math.round((maxX - minX + 1) * marginRatio);
  const padY = Math.round((maxY - minY + 1) * marginRatio);
  const sx = Math.max(0, minX - padX);
  const sy = Math.max(0, minY - padY);
  const sw = Math.min(width - sx, maxX - minX + 1 + padX * 2);
  const sh = Math.min(height - sy, maxY - minY + 1 + padY);

  const out = document.createElement('canvas');
  out.width = sw;
  out.height = sh;
  const octx = out.getContext('2d');
  if (!octx) return source;
  octx.drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);
  return out;
}

/**
 * Automatically removes the background from a player portrait in-browser using MediaPipe
 * Selfie Segmenter, smooths hair/jersey edges, trims excess transparent margin, and returns a transparent WebP File.
 */
export async function removeImageBackgroundInBrowser(
  file: File,
  options?: { maxDimension?: number; quality?: number }
): Promise<File> {
  const maxDim = options?.maxDimension ?? 1024;
  const quality = options?.quality ?? 0.9;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await decodeImageElement(objectUrl);
    let w = img.naturalWidth || img.width;
    let h = img.naturalHeight || img.height;
    if (!w || !h) {
      throw new Error('Could not decode image dimensions.');
    }

    if (w > maxDim || h > maxDim) {
      const s = Math.min(maxDim / w, maxDim / h);
      w = Math.round(w * s);
      h = Math.round(h * s);
    }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('2D canvas context unavailable.');

    ctx.drawImage(img, 0, 0, w, h);

    const segmenter = await getOrCreateSegmenter();
    const result = segmenter.segment(canvas);

    try {
      const masks = result.confidenceMasks;
      if (!masks || masks.length === 0) {
        throw new Error('No segmentation mask produced for this image.');
      }

      const labels = segmenter.getLabels().map((l) => l.toLowerCase());
      let maskIdx = labels.findIndex(
        (l) => l.includes('person') || l.includes('selfie') || l.includes('foreground')
      );
      if (maskIdx === -1) {
        maskIdx = masks.length > 1 ? 1 : 0;
      }

      const rawMask = masks[maskIdx].getAsFloat32Array();
      const maskW = masks[maskIdx].width;
      const maskH = masks[maskIdx].height;

      // Verify foreground vs background orientation (corners vs center sample)
      const tl = rawMask[0] ?? 0;
      const tr = rawMask[maskW - 1] ?? 0;
      const center = rawMask[Math.floor(maskH / 2) * maskW + Math.floor(maskW / 2)] ?? 0;
      const invertMask = (tl + tr) / 2 > center + 0.15;

      // Separable-free fast 3x3 smoothing pass on float mask for soft cutout feathering
      const smoothed = new Float32Array(rawMask.length);
      for (let y = 0; y < maskH; y++) {
        for (let x = 0; x < maskW; x++) {
          let sum = 0;
          let count = 0;
          for (let dy = -1; dy <= 1; dy++) {
            const ny = y + dy;
            if (ny < 0 || ny >= maskH) continue;
            for (let dx = -1; dx <= 1; dx++) {
              const nx = x + dx;
              if (nx < 0 || nx >= maskW) continue;
              const raw = rawMask[ny * maskW + nx];
              sum += invertMask ? 1 - raw : raw;
              count++;
            }
          }
          smoothed[y * maskW + x] = sum / count;
        }
      }

      const imageData = ctx.getImageData(0, 0, w, h);
      const px = imageData.data;

      for (let y = 0; y < h; y++) {
        const my = Math.min(maskH - 1, Math.floor((y / h) * maskH));
        for (let x = 0; x < w; x++) {
          const mx = Math.min(maskW - 1, Math.floor((x / w) * maskW));
          const conf = smoothed[my * maskW + mx];
          const alpha = smoothstep(0.24, 0.72, conf);
          const idx = (y * w + x) * 4;
          px[idx + 3] = Math.round(px[idx + 3] * alpha);
        }
      }

      ctx.putImageData(imageData, 0, 0);
    } finally {
      result.close();
    }

    const trimmed = trimTransparentCanvas(canvas, 0.02);

    const blob = await new Promise<Blob | null>((resolve) =>
      trimmed.toBlob((b) => resolve(b), 'image/webp', quality)
    );
    if (!blob) throw new Error('Failed to encode transparent WebP cutout.');

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'player-cutout';
    return new File([blob], `${baseName}-cutout.webp`, { type: 'image/webp' });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Renders the user's framed portrait/cutout into a crisp 1024x1024 (1:1 square) WebP file
 * applying their exact fit mode (cover/contain), zoom scale, X/Y offset, and horizontal flip.
 */
export async function renderCustomSquareWebpInBrowser(
  file: File,
  options: {
    fit?: 'cover' | 'contain';
    scale?: number;
    offsetXPercent?: number;
    offsetYPercent?: number;
    flipX?: boolean;
    outputSize?: number;
    quality?: number;
  }
): Promise<File> {
  const size = options.outputSize ?? 1024;
  const quality = options.quality ?? 0.88;
  const fit = options.fit ?? 'cover';
  const zoom = Math.max(0.5, Math.min(3, options.scale ?? 1));
  const ox = ((options.offsetXPercent ?? 0) / 100) * size;
  const oy = ((options.offsetYPercent ?? 0) / 100) * size;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await decodeImageElement(objectUrl);
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return file;

    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    const baseScale =
      fit === 'cover' ? Math.max(size / iw, size / ih) : Math.min(size / iw, size / ih);
    const drawW = iw * baseScale * zoom;
    const drawH = ih * baseScale * zoom;

    const centerX = size / 2 + ox;
    const centerY =
      fit === 'cover'
        ? drawH / 2 + (size - drawH) * 0.15 + oy
        : size - drawH / 2 + oy;

    ctx.save();
    ctx.translate(centerX, centerY);
    if (options.flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/webp', quality)
    );
    if (!blob) return file;

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'player-square';
    return new File([blob], `${baseName}-square.webp`, { type: 'image/webp' });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
