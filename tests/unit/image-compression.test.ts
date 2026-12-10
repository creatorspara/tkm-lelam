import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { compressImageToWebp } from '@/lib/services/image-compression';

describe('compressImageToWebp', () => {
  it('converts a PNG buffer into compressed WebP and respects max dimensions', async () => {
    const syntheticPng = await sharp({
      create: {
        width: 1600,
        height: 1200,
        channels: 4,
        background: { r: 108, g: 77, b: 255, alpha: 1 },
      },
    })
      .png()
      .toBuffer();

    const result = await compressImageToWebp(syntheticPng, {
      maxWidth: 800,
      maxHeight: 800,
      quality: 80,
    });

    expect(result.contentType).toBe('image/webp');
    expect(result.buffer.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(result.buffer.subarray(8, 12).toString('ascii')).toBe('WEBP');
    expect(result.width).toBe(800);
    expect(result.height).toBe(600);
    expect(result.compressedBytes).toBe(result.buffer.byteLength);
  });

  it('converts an SVG buffer into compressed WebP', async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320"><rect width="320" height="320" fill="#6C4DFF"/></svg>',
      'utf8'
    );

    const result = await compressImageToWebp(svg);

    expect(result.contentType).toBe('image/webp');
    expect(result.buffer.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(result.buffer.subarray(8, 12).toString('ascii')).toBe('WEBP');
    expect(result.width).toBe(320);
    expect(result.height).toBe(320);
  });
});
