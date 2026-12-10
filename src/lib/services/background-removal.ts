import { getBgRemovalConfig } from '@/lib/env';
import type { BgRemovalStatus } from '@/types/database';

export interface BgRemovalResult {
  status: BgRemovalStatus;
  cutoutBuffer?: Buffer;
  contentType?: string;
  provider: 'removebg' | 'custom' | 'unconfigured';
  message: string;
}

/**
 * Configurable Background Removal Adapter (Part 13):
 * - Uses REMOVE_BG_API_KEY (remove.bg v1.0) or BG_REMOVAL_ENDPOINT if configured.
 * - Never fakes background removal when unconfigured: returns explicit 'fallback' status
 *   with a clear diagnostic message so the admin UI surfaces integration state honestly.
 */
export async function removePlayerPhotoBackground(
  imageBuffer: Buffer,
  fileName: string
): Promise<BgRemovalResult> {
  const config = getBgRemovalConfig();

  if (config.provider === 'unconfigured') {
    return {
      status: 'fallback',
      provider: 'unconfigured',
      message:
        'Background removal provider not configured (set REMOVE_BG_API_KEY or BG_REMOVAL_ENDPOINT). Stored original photo safely.',
    };
  }

  try {
    const formData = new FormData();
    const blob = new Blob([new Uint8Array(imageBuffer)], { type: 'image/png' });
    formData.append('image_file', blob, fileName);

    if (config.provider === 'removebg' && config.apiKey) {
      formData.append('size', 'auto');
      formData.append('format', 'png');
      const res = await fetch('https://api.remove.bg/v1.0/removebg', {
        method: 'POST',
        headers: {
          'X-Api-Key': config.apiKey,
        },
        body: formData,
      });

      if (!res.ok) {
        const errText = await res.text();
        return {
          status: 'failed',
          provider: 'removebg',
          message: `remove.bg returned ${res.status}: ${errText.slice(0, 180)}`,
        };
      }

      const arrayBuf = await res.arrayBuffer();
      return {
        status: 'completed',
        provider: 'removebg',
        cutoutBuffer: Buffer.from(arrayBuf),
        contentType: 'image/png',
        message: 'Transparent PNG cutout generated via remove.bg.',
      };
    }

    if (config.provider === 'custom' && config.endpoint) {
      const headers: Record<string, string> = {};
      if (config.apiKey) {
        headers['Authorization'] = `Bearer ${config.apiKey}`;
      }
      const res = await fetch(config.endpoint, {
        method: 'POST',
        headers,
        body: formData,
      });

      if (!res.ok) {
        return {
          status: 'failed',
          provider: 'custom',
          message: `Custom background removal service returned ${res.status}.`,
        };
      }

      const arrayBuf = await res.arrayBuffer();
      return {
        status: 'completed',
        provider: 'custom',
        cutoutBuffer: Buffer.from(arrayBuf),
        contentType: 'image/png',
        message: 'Transparent PNG cutout generated via configured background removal service.',
      };
    }

    return {
      status: 'fallback',
      provider: 'unconfigured',
      message: 'No valid background removal endpoint configured.',
    };
  } catch (err) {
    return {
      status: 'failed',
      provider: config.provider,
      message:
        err instanceof Error
          ? `Background removal request failed: ${err.message}`
          : 'Background removal request failed.',
    };
  }
}
