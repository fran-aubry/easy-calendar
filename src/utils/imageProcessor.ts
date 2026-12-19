import { MONTH_NAMES } from './calendarMath';

export const MAX_FIRESTORE_IMAGE_CHARS = 780_000;

/**
 * Compresses an uploaded image file to a crisp, A4-half-page-friendly JPEG data URL
 * guaranteed to stay safely under Firestore's 1 MiB document size limit.
 */
export async function compressImageFile(
  file: File,
  maxWidth = 1180,
  maxHeight = 940,
  quality = 0.78
): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const initial = await resizeDataUrl(rawDataUrl, maxWidth, maxHeight, quality);
  return ensureFirestoreSafeDataUrl(initial);
}

/**
 * Ensures a JPEG data URL stays comfortably below Firestore's 1 MiB per-document limit.
 */
export async function ensureFirestoreSafeDataUrl(
  dataUrl: string,
  maxChars = MAX_FIRESTORE_IMAGE_CHARS
): Promise<string> {
  if (dataUrl.length <= maxChars) return dataUrl;

  const attempts: Array<[number, number, number]> = [
    [1080, 860, 0.72],
    [960, 760, 0.66],
    [840, 670, 0.6],
    [720, 570, 0.54],
  ];

  let current = dataUrl;
  for (const [w, h, q] of attempts) {
    current = await resizeDataUrl(current, w, h, q);
    if (current.length <= maxChars) return current;
  }
  return current;
}

export function resizeDataUrl(
  dataUrl: string,
  maxWidth: number,
  maxHeight: number,
  quality: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(maxWidth / img.width, maxHeight / img.height, 1);
      const targetW = Math.max(1, Math.round(img.width * ratio));
      const targetH = Math.max(1, Math.round(img.height * ratio));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas 2D context unavailable'));
        return;
      }

      // Crisp cotton-white backing for transparent PNGs/WebPs
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, targetW, targetH);

      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => reject(new Error('Could not decode uploaded image'));
    img.src = dataUrl;
  });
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
