export type ImagePreset = 'logo' | 'favicon' | 'cover' | 'service' | 'product' | 'gallery' | 'staff';

interface PresetConfig {
  maxWidth: number;
  maxHeight: number;
  maxChars: number;
  initialQuality: number;
}

export const IMAGE_PRESETS: Record<ImagePreset, PresetConfig> = {
  logo: { maxWidth: 280, maxHeight: 280, maxChars: 52000, initialQuality: 0.84 },
  favicon: { maxWidth: 96, maxHeight: 96, maxChars: 18000, initialQuality: 0.82 },
  cover: { maxWidth: 1080, maxHeight: 620, maxChars: 150000, initialQuality: 0.78 },
  service: { maxWidth: 640, maxHeight: 480, maxChars: 55000, initialQuality: 0.76 },
  product: { maxWidth: 640, maxHeight: 640, maxChars: 55000, initialQuality: 0.76 },
  gallery: { maxWidth: 920, maxHeight: 920, maxChars: 120000, initialQuality: 0.76 },
  staff: { maxWidth: 320, maxHeight: 320, maxChars: 45000, initialQuality: 0.8 },
};

const MAX_RAW_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

export function isValidImageSrc(value?: string | null): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    /^data:image\/(webp|jpeg|jpg|png|gif);base64,/i.test(trimmed)
  );
}

export function isDataImageUrl(value?: string | null): boolean {
  if (!value) return false;
  return /^data:image\//i.test(value.trim());
}

export function approxDataUrlBytes(dataUrl: string): number {
  if (!isDataImageUrl(dataUrl)) return dataUrl.length;
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const b64Len = dataUrl.length - commaIdx - 1;
  return Math.round((b64Len * 3) / 4);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read that image file. Try a JPG, PNG, or WebP photo.'));
    };
    img.src = objectUrl;
  });
}

function canvasToDataUrl(
  canvas: HTMLCanvasElement,
  mime: 'image/webp' | 'image/jpeg',
  quality: number,
): string {
  try {
    const url = canvas.toDataURL(mime, quality);
    // Some browsers silently fall back to PNG if WebP encoding isn't supported.
    if (mime === 'image/webp' && !url.startsWith('data:image/webp')) {
      return canvas.toDataURL('image/jpeg', quality);
    }
    return url;
  } catch {
    return canvas.toDataURL('image/jpeg', quality);
  }
}

/**
 * Resizes and compresses a photo/logo from a phone or computer into a compact
 * WebP/JPEG data URL that fits cleanly inside Firestore document limits (Spark free plan).
 */
export async function compressImageFile(file: File, preset: ImagePreset): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (JPG, PNG, or WebP).');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('That photo is over 15 MB. Please choose a smaller image.');
  }

  const cfg = IMAGE_PRESETS[preset];
  const img = await loadImageElement(file);
  const srcW = img.naturalWidth || img.width || 1;
  const srcH = img.naturalHeight || img.height || 1;

  // Preserve transparency for small PNG/WebP logos/favicons if the image is already small.
  const keepPng =
    (preset === 'logo' || preset === 'favicon') &&
    (file.type === 'image/png' || file.type === 'image/webp');

  let scale = Math.min(1, cfg.maxWidth / srcW, cfg.maxHeight / srcH);
  let best = '';

  for (let pass = 0; pass < 5; pass++) {
    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processing is not supported on this browser.');

    if (!keepPng) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);

    // Step quality down cleanly to hit target size.
    let quality = Math.max(0.45, cfg.initialQuality - pass * 0.08);
    for (let qAttempt = 0; qAttempt < 3; qAttempt++) {
      const candidate = canvasToDataUrl(canvas, 'image/webp', quality);
      best = candidate;
      if (candidate.length <= cfg.maxChars) {
        return candidate;
      }
      quality = Math.max(0.4, quality - 0.12);
    }
    scale *= 0.78;
  }

  if (best && best.length <= cfg.maxChars * 1.15) {
    return best;
  }
  throw new Error('Could not compress this image small enough. Please pick a simpler or smaller photo.');
}

export async function compressImageFiles(
  files: FileList | File[],
  preset: ImagePreset,
  maxCount = 12,
): Promise<{ images: string[]; errors: string[] }> {
  const list = Array.from(files).slice(0, maxCount);
  const images: string[] = [];
  const errors: string[] = [];
  for (const file of list) {
    try {
      const dataUrl = await compressImageFile(file, preset);
      images.push(dataUrl);
    } catch (err) {
      errors.push(`${file.name}: ${err instanceof Error ? err.message : 'failed'}`);
    }
  }
  return { images, errors };
}
