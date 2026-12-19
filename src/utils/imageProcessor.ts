import { MONTH_NAMES } from './calendarMath';

export const MAX_FIRESTORE_IMAGE_CHARS = 780_000;
const MAX_PASSTHROUGH_DIM = 4960;
const MAX_FULL_QUALITY_CACHE_ENTRIES = 24;

// Keeps the uncompressed original upload in memory for the current session so PDF
// exports can embed the full original file even when a huge photo had to be resized
// to stay under Firestore's 1 MiB document size limit.
const fullQualityImageCache = new Map<string, string>();

function rememberFullQualityImage(syncedDataUrl: string, originalDataUrl: string) {
  if (syncedDataUrl === originalDataUrl) return;
  if (fullQualityImageCache.has(syncedDataUrl)) {
    fullQualityImageCache.delete(syncedDataUrl);
  } else if (fullQualityImageCache.size >= MAX_FULL_QUALITY_CACHE_ENTRIES) {
    const oldestKey = fullQualityImageCache.keys().next().value;
    if (oldestKey !== undefined) {
      fullQualityImageCache.delete(oldestKey);
    }
  }
  fullQualityImageCache.set(syncedDataUrl, originalDataUrl);
}

/**
 * Returns the full-resolution original data URL from the current session if one
 * was cached when compressing an oversized upload for Firestore; otherwise returns
 * the synced data URL as-is.
 */
export function getFullQualityImage(syncedDataUrl: string | null): string | null {
  if (!syncedDataUrl) return null;
  return fullQualityImageCache.get(syncedDataUrl) ?? syncedDataUrl;
}

/**
 * Reads the EXIF Orientation tag (1..8) from a JPEG data URL without decoding pixels.
 * Returns 1 when no orientation tag is present or the image is not a JPEG.
 */
export function getJpegExifOrientation(dataUrl: string): number {
  const prefix = 'data:image/jpeg;base64,';
  if (!dataUrl.startsWith(prefix)) return 1;

  try {
    // EXIF APP1 lives within the first 64 KB of a JPEG; decode at most ~96 KB
    const b64 = dataUrl.slice(prefix.length);
    const sliceLen = Math.min(b64.length, 131072) & ~3;
    if (sliceLen < 16) return 1;
    const binary = atob(b64.slice(0, sliceLen));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const view = new DataView(bytes.buffer);
    if (view.byteLength < 4 || view.getUint16(0, false) !== 0xffd8) return 1;

    let offset = 2;
    while (offset + 4 <= view.byteLength) {
      if (bytes[offset] !== 0xff) break;
      while (offset < view.byteLength && bytes[offset] === 0xff) {
        offset++;
      }
      if (offset >= view.byteLength) break;
      const marker = bytes[offset++];
      if (marker === 0xd9 || marker === 0xda) break; // EOI or SOS
      if (offset + 2 > view.byteLength) break;
      const segLen = view.getUint16(offset, false);
      if (segLen < 2 || offset + segLen > view.byteLength) break;

      if (marker === 0xe1 && segLen >= 16) {
        // Check "Exif\0\0"
        if (
          bytes[offset + 2] === 0x45 &&
          bytes[offset + 3] === 0x78 &&
          bytes[offset + 4] === 0x69 &&
          bytes[offset + 5] === 0x66 &&
          bytes[offset + 6] === 0x00 &&
          bytes[offset + 7] === 0x00
        ) {
          const tiffStart = offset + 8;
          const byteOrder = view.getUint16(tiffStart, false);
          const littleEndian = byteOrder === 0x4949;
          if (!littleEndian && byteOrder !== 0x4d4d) return 1;
          if (view.getUint16(tiffStart + 2, littleEndian) !== 0x002a) return 1;
          const ifdOffset = tiffStart + view.getUint32(tiffStart + 4, littleEndian);
          if (ifdOffset + 2 > view.byteLength) return 1;
          const entries = view.getUint16(ifdOffset, littleEndian);
          for (let i = 0; i < entries; i++) {
            const entryOffset = ifdOffset + 2 + i * 12;
            if (entryOffset + 12 > view.byteLength) break;
            if (view.getUint16(entryOffset, littleEndian) === 0x0112) {
              return view.getUint16(entryOffset + 8, littleEndian);
            }
          }
          return 1;
        }
      }
      offset += segLen;
    }
  } catch {
    return 1;
  }
  return 1;
}

// 300 DPI half-A4 is 2480 x 1754 px; start high and step down gradually without generational loss
const FIRESTORE_JPEG_LADDER: Array<[number, number, number]> = [
  [2480, 2480, 0.9],
  [2480, 2480, 0.84],
  [2480, 2480, 0.78],
  [2100, 2100, 0.82],
  [2100, 2100, 0.74],
  [1800, 1800, 0.78],
  [1600, 1600, 0.72],
  [1400, 1400, 0.68],
  [1200, 1200, 0.64],
  [960, 960, 0.58],
];

function isFirestoreAllowedMime(dataUrl: string): boolean {
  return (
    dataUrl.startsWith('data:image/jpeg;base64,') ||
    dataUrl.startsWith('data:image/png;base64,') ||
    dataUrl.startsWith('data:image/webp;base64,')
  );
}

function loadImageElement(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode uploaded image'));
    img.src = dataUrl;
  });
}

function renderImageToDataUrl(
  img: HTMLImageElement,
  maxWidth: number,
  maxHeight: number,
  mimeType: 'image/jpeg' | 'image/png',
  quality?: number
): string {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const ratio = Math.min(maxWidth / srcW, maxHeight / srcH, 1);
  const targetW = Math.max(1, Math.round(srcW * ratio));
  const targetH = Math.max(1, Math.round(srcH * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  if (mimeType === 'image/jpeg') {
    // Crisp cotton-white backing for transparent PNGs/WebPs converted to JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const out =
    mimeType === 'image/png'
      ? canvas.toDataURL('image/png')
      : canvas.toDataURL('image/jpeg', quality ?? 0.88);
  canvas.width = 0;
  canvas.height = 0;
  return out;
}

/**
 * Prepares an uploaded image for high-resolution printing while staying
 * safely under Firestore's 1 MiB document size limit.
 *
 * - If the file is already a supported JPEG/PNG/WebP that fits within the budget
 *   and reasonable pixel bounds (and has normal EXIF orientation), keeps it
 *   completely untouched.
 * - Otherwise resizes/compresses from the original image along a high-res ladder
 *   starting at 300 DPI (2480 px) for Firestore sync, while caching the untouched
 *   original in memory so PDF exports during this session embed full original quality.
 */
export async function compressImageFile(
  file: File,
  maxWidth = 2480,
  maxHeight = 2480,
  quality = 0.9
): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const exifOrientation = getJpegExifOrientation(rawDataUrl);

  // Keep original file verbatim when already Firestore-safe, properly oriented, and print-ready
  if (
    isFirestoreAllowedMime(rawDataUrl) &&
    rawDataUrl.length <= MAX_FIRESTORE_IMAGE_CHARS &&
    srcW <= MAX_PASSTHROUGH_DIM &&
    srcH <= MAX_PASSTHROUGH_DIM &&
    exifOrientation === 1
  ) {
    return rawDataUrl;
  }

  // For lossless PNG/SVG/GIF inputs, try keeping lossless PNG at 300 DPI first
  const preferPng =
    file.type === 'image/png' ||
    file.type === 'image/svg+xml' ||
    rawDataUrl.startsWith('data:image/png;base64,');
  if (preferPng) {
    const resizedPng = renderImageToDataUrl(img, maxWidth, maxHeight, 'image/png');
    if (resizedPng.length <= MAX_FIRESTORE_IMAGE_CHARS) {
      rememberFullQualityImage(resizedPng, rawDataUrl);
      return resizedPng;
    }
  }

  const initial = renderImageToDataUrl(img, maxWidth, maxHeight, 'image/jpeg', quality);
  if (initial.length <= MAX_FIRESTORE_IMAGE_CHARS) {
    rememberFullQualityImage(initial, rawDataUrl);
    return initial;
  }

  const fitted = fitImageToFirestoreBudget(img, MAX_FIRESTORE_IMAGE_CHARS);
  rememberFullQualityImage(fitted, rawDataUrl);
  return fitted;
}

function fitImageToFirestoreBudget(
  img: HTMLImageElement,
  maxChars: number
): string {
  let last = '';
  for (const [w, h, q] of FIRESTORE_JPEG_LADDER) {
    last = renderImageToDataUrl(img, w, h, 'image/jpeg', q);
    if (last.length <= maxChars) return last;
  }
  return last;
}

/**
 * Ensures an image data URL stays comfortably below Firestore's 1 MiB per-document limit.
 */
export async function ensureFirestoreSafeDataUrl(
  dataUrl: string,
  maxChars = MAX_FIRESTORE_IMAGE_CHARS
): Promise<string> {
  if (isFirestoreAllowedMime(dataUrl) && dataUrl.length <= maxChars) {
    return dataUrl;
  }

  const img = await loadImageElement(dataUrl);
  if (dataUrl.startsWith('data:image/png;base64,')) {
    const resizedPng = renderImageToDataUrl(img, 2480, 2480, 'image/png');
    if (resizedPng.length <= maxChars) return resizedPng;
  }
  return fitImageToFirestoreBudget(img, maxChars);
}

export async function resizeDataUrl(
  dataUrl: string,
  maxWidth: number,
  maxHeight: number,
  quality: number
): Promise<string> {
  const img = await loadImageElement(dataUrl);
  return renderImageToDataUrl(img, maxWidth, maxHeight, 'image/jpeg', quality);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

interface BotanicalPalette {
  bgTop: string;
  bgBottom: string;
  accentA: string;
  accentB: string;
  stem: string;
  caption: string;
  motif: 'fern' | 'sun' | 'arch' | 'olive' | 'blossom' | 'horizon';
}

const SEASONAL_PALETTES: BotanicalPalette[] = [
  { bgTop: '#E5ECE7', bgBottom: '#CDDCD2', accentA: '#04442C', accentB: '#5F7E6D', stem: '#245C42', caption: 'Winter Pine', motif: 'fern' },
  { bgTop: '#EFE8E1', bgBottom: '#DECFC3', accentA: '#5F2B2D', accentB: '#994626', stem: '#404943', caption: 'Late Frost Camellia', motif: 'blossom' },
  { bgTop: '#E8EFE5', bgBottom: '#D3E2CE', accentA: '#245C42', accentB: '#89A886', stem: '#04442C', caption: 'Early Spring Sprout', motif: 'olive' },
  { bgTop: '#F3EDE4', bgBottom: '#E6D9C6', accentA: '#994626', accentB: '#D48A6A', stem: '#245C42', caption: 'April Orchard', motif: 'blossom' },
  { bgTop: '#E4EFE8', bgBottom: '#C7DFCF', accentA: '#04442C', accentB: '#3E7A5D', stem: '#04442C', caption: 'Meadow Fern', motif: 'fern' },
  { bgTop: '#F5EFE2', bgBottom: '#E7DAC0', accentA: '#994626', accentB: '#C77A44', stem: '#245C42', caption: 'Summer Solstice', motif: 'sun' },
  { bgTop: '#EFEAE0', bgBottom: '#DFD2BC', accentA: '#245C42', accentB: '#994626', stem: '#04442C', caption: 'Olive Grove', motif: 'olive' },
  { bgTop: '#F4E8DF', bgBottom: '#E5CCB9', accentA: '#994626', accentB: '#5F2B2D', stem: '#762C0D', caption: 'Late Summer Sun', motif: 'arch' },
  { bgTop: '#ECECE4', bgBottom: '#D7D8C7', accentA: '#404943', accentB: '#994626', stem: '#245C42', caption: 'Autumn Equinox', motif: 'horizon' },
  { bgTop: '#F1E5DC', bgBottom: '#DEC5B3', accentA: '#994626', accentB: '#5F2B2D', stem: '#5F2B2D', caption: 'October Harvest', motif: 'blossom' },
  { bgTop: '#E6EAE7', bgBottom: '#CED6D0', accentA: '#245C42', accentB: '#5F2B2D', stem: '#191C1A', caption: 'November Mist', motif: 'arch' },
  { bgTop: '#E2EBE6', bgBottom: '#C5D8CD', accentA: '#04442C', accentB: '#994626', stem: '#04442C', caption: 'Winter Evergreen', motif: 'fern' },
];

/**
 * Generates an editorial botanical print plate on canvas so anyone can
 * immediately preview and export a full 12-month calendar.
 */
export function generateBotanicalSampleImage(monthIndex: number): {
  dataUrl: string;
  caption: string;
} {
  const palette = SEASONAL_PALETTES[monthIndex % 12];
  const w = 1000;
  const h = 680;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Soft paper gradient
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, palette.bgTop);
  grad.addColorStop(1, palette.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle archival frame border inside plate
  ctx.strokeStyle = 'rgba(25, 28, 26, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 32, w - 64, h - 64);

  // Organic sun / paper disc
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = palette.accentB;
  ctx.beginPath();
  ctx.arc(w * 0.68, h * 0.34, 150, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Botanical artwork by motif
  ctx.save();
  if (palette.motif === 'fern') {
    ctx.strokeStyle = palette.stem;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.44, h * 0.86);
    ctx.quadraticCurveTo(w * 0.48, h * 0.46, w * 0.56, h * 0.16);
    ctx.stroke();

    for (let i = 0; i < 11; i++) {
      const t = 0.15 + i * 0.068;
      const cx = w * (0.44 + t * 0.12);
      const cy = h * (0.84 - t * 0.66);
      const leafLen = 95 * (1 - t * 0.45);

      ctx.fillStyle = i % 2 === 0 ? palette.accentA : palette.stem;
      ctx.globalAlpha = 0.82;

      // Left frond
      ctx.beginPath();
      ctx.ellipse(cx - leafLen * 0.48, cy - 8, leafLen * 0.52, 14, -0.35, 0, Math.PI * 2);
      ctx.fill();

      // Right frond
      ctx.beginPath();
      ctx.ellipse(cx + leafLen * 0.48, cy - 12, leafLen * 0.52, 14, 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (palette.motif === 'blossom') {
    ctx.strokeStyle = palette.stem;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.24, h * 0.82);
    ctx.bezierCurveTo(w * 0.38, h * 0.62, w * 0.52, h * 0.44, w * 0.72, h * 0.28);
    ctx.stroke();

    const blooms = [
      { x: 0.44, y: 0.54, r: 46 },
      { x: 0.58, y: 0.4, r: 58 },
      { x: 0.71, y: 0.29, r: 36 },
      { x: 0.36, y: 0.64, r: 32 },
    ];
    for (const b of blooms) {
      for (let p = 0; p < 5; p++) {
        const ang = (p * Math.PI * 2) / 5;
        ctx.fillStyle = p % 2 === 0 ? palette.accentA : palette.accentB;
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.ellipse(
          w * b.x + Math.cos(ang) * (b.r * 0.55),
          h * b.y + Math.sin(ang) * (b.r * 0.55),
          b.r * 0.58,
          b.r * 0.36,
          ang,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.fillStyle = '#F8FAF6';
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      ctx.arc(w * b.x, h * b.y, b.r * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (palette.motif === 'olive') {
    ctx.strokeStyle = palette.stem;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.25, h * 0.72);
    ctx.quadraticCurveTo(w * 0.52, h * 0.5, w * 0.76, h * 0.26);
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const t = 0.14 + i * 0.1;
      const bx = w * (0.25 + t * 0.51);
      const by = h * (0.72 - t * 0.46);
      ctx.fillStyle = palette.accentA;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.ellipse(bx - 28, by - 34, 48, 15, -1.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(bx + 34, by + 22, 46, 14, 0.35, 0, Math.PI * 2);
      ctx.fill();

      if (i % 2 === 1) {
        ctx.fillStyle = palette.accentB;
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(bx + 8, by + 16, 11, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (palette.motif === 'sun') {
    // Minimalist hills + warm sun
    ctx.fillStyle = palette.accentB;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.38, 108, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = palette.stem;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.moveTo(32, h - 32);
    ctx.quadraticCurveTo(w * 0.32, h * 0.5, w * 0.65, h * 0.7);
    ctx.quadraticCurveTo(w * 0.84, h * 0.8, w - 32, h * 0.62);
    ctx.lineTo(w - 32, h - 32);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = palette.accentA;
    ctx.globalAlpha = 0.82;
    ctx.beginPath();
    ctx.moveTo(32, h - 32);
    ctx.quadraticCurveTo(w * 0.42, h * 0.66, w - 32, h * 0.78);
    ctx.lineTo(w - 32, h - 32);
    ctx.closePath();
    ctx.fill();
  } else if (palette.motif === 'arch') {
    // Letterpress botanical arch
    ctx.fillStyle = palette.accentA;
    ctx.globalAlpha = 0.82;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.45, 165, Math.PI, 0, false);
    ctx.lineTo(w * 0.5 + 165, h * 0.84);
    ctx.lineTo(w * 0.5 - 165, h * 0.84);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = palette.bgTop;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.49, 98, Math.PI, 0, false);
    ctx.lineTo(w * 0.5 + 98, h * 0.84);
    ctx.lineTo(w * 0.5 - 98, h * 0.84);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = palette.accentB;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.48, 36, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Horizon layered waves
    const bands = [
      { y: 0.56, amp: 32, color: palette.accentB, alpha: 0.55 },
      { y: 0.66, amp: 28, color: palette.stem, alpha: 0.7 },
      { y: 0.76, amp: 20, color: palette.accentA, alpha: 0.85 },
    ];
    for (const band of bands) {
      ctx.fillStyle = band.color;
      ctx.globalAlpha = band.alpha;
      ctx.beginPath();
      ctx.moveTo(32, h * band.y);
      ctx.bezierCurveTo(
        w * 0.35,
        h * band.y - band.amp * 2,
        w * 0.65,
        h * band.y + band.amp * 2,
        w - 32,
        h * band.y
      );
      ctx.lineTo(w - 32, h - 32);
      ctx.lineTo(32, h - 32);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();

  // Subtle archival plate index label
  ctx.fillStyle = 'rgba(25, 28, 26, 0.55)';
  ctx.font = '500 18px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    `NO. ${String(monthIndex + 1).padStart(2, '0')} — ${MONTH_NAMES[monthIndex].toUpperCase()}`,
    56,
    72
  );

  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.8),
    caption: palette.caption,
  };
}
