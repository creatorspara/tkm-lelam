import 'server-only';
import sharp from 'sharp';

export interface CompressedWebpResult {
  buffer: Buffer;
  contentType: 'image/webp';
  width?: number;
  height?: number;
  originalBytes: number;
  compressedBytes: number;
}

/**
 * Converts any supported raster image format (PNG, JPEG, WEBP, GIF, AVIF, TIFF, HEIF/HEIC where supported)
 * into an orientation-corrected, resized, compressed WebP buffer ready for Backblaze B2 storage.
 */
export async function compressImageToWebp(
  inputBuffer: Buffer,
  options?: {
    maxWidth?: number;
    maxHeight?: number;
    quality?: number;
  }
): Promise<CompressedWebpResult> {
  const maxWidth = options?.maxWidth ?? 1024;
  const maxHeight = options?.maxHeight ?? 1024;
  const quality = options?.quality ?? 82;

  const { data, info } = await sharp(inputBuffer, { failOn: 'none' })
    .rotate()
    .resize(maxWidth, maxHeight, {
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp({ quality, alphaQuality: 92, effort: 4 })
    .toBuffer({ resolveWithObject: true });

  return {
    buffer: data,
    contentType: 'image/webp',
    width: info.width,
    height: info.height,
    originalBytes: inputBuffer.byteLength,
    compressedBytes: data.byteLength,
  };
}
