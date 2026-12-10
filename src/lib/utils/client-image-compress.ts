'use client';

/**
 * Compresses any browser-readable image file (PNG, JPG, WEBP, GIF, AVIF, BMP, etc.)
 * into a resized WebP File client-side before upload so mobile uploads stay fast and lightweight.
 * Falls back to the original File if the browser cannot decode a format (e.g. raw TIFF/HEIC),
 * allowing server-side `sharp` to convert it cleanly.
 */
export async function compressImageFileInBrowser(
  file: File,
  options?: { maxDimension?: number; quality?: number }
): Promise<File> {
  const maxDim = options?.maxDimension ?? 1024;
  const quality = options?.quality ?? 0.84;

  if (file.type === 'image/svg+xml') return file;

  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = (err) => reject(err);
        el.src = objectUrl;
      });

      let targetW = img.naturalWidth || img.width;
      let targetH = img.naturalHeight || img.height;
      if (!targetW || !targetH) return file;

      if (targetW > maxDim || targetH > maxDim) {
        const scale = Math.min(maxDim / targetW, maxDim / targetH);
        targetW = Math.round(targetW * scale);
        targetH = Math.round(targetH * scale);
      }

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return file;

      ctx.drawImage(img, 0, 0, targetW, targetH);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/webp', quality)
      );

      if (!blob) return file;

      const baseName = file.name.replace(/\.[^.]+$/, '') || 'player-photo';
      return new File([blob], `${baseName}.webp`, { type: 'image/webp' });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return file;
  }
}
