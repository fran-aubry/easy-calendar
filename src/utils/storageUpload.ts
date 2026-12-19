import {
  deleteObject,
  getBlob,
  getDownloadURL,
  ref,
  uploadBytesResumable,
} from 'firebase/storage';
import { storage } from '../firebase';

export const MAX_STORAGE_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MiB (matches storage.rules)
const MAX_BLOB_CACHE_ENTRIES = 24;

// Same-session in-memory Blob cache keyed by download URL so immediate PDF export
// avoids re-downloading from Cloud Storage and preserves exact uploaded bytes.
const sessionBlobCache = new Map<string, Blob>();

function rememberSessionBlob(imageUrl: string, blob: Blob) {
  if (sessionBlobCache.has(imageUrl)) {
    sessionBlobCache.delete(imageUrl);
  } else if (sessionBlobCache.size >= MAX_BLOB_CACHE_ENTRIES) {
    const oldestKey = sessionBlobCache.keys().next().value;
    if (oldestKey !== undefined) {
      sessionBlobCache.delete(oldestKey);
    }
  }
  sessionBlobCache.set(imageUrl, blob);
}

/**
 * Extracts the fixed Storage slot index (0..11) from a storagePath, if present.
 */
export function extractStorageSlotId(storagePath: string | null | undefined): number | null {
  if (!storagePath) return null;
  const match = /^calendars\/[A-Za-z0-9_-]{12,48}\/photos\/([0-9]|10|11)$/.exec(storagePath);
  return match ? Number(match[1]) : null;
}

/**
 * Picks a fixed Storage slot ID (0..11) for a month upload:
 * reuses the month's existing slot when replacing, otherwise picks an unused slot.
 */
export function pickStorageSlotId(
  preferredMonthIndex: number,
  currentSlotPath: string | null | undefined,
  usedStoragePaths: Array<string | null | undefined>
): number {
  const existing = extractStorageSlotId(currentSlotPath);
  if (existing !== null) return existing;

  const used = new Set<number>();
  for (const p of usedStoragePaths) {
    const id = extractStorageSlotId(p);
    if (id !== null) used.add(id);
  }

  const preferred = Math.max(0, Math.min(11, Math.round(preferredMonthIndex)));
  if (!used.has(preferred)) return preferred;

  for (let i = 0; i < 12; i++) {
    if (!used.has(i)) return i;
  }
  return preferred;
}

function getJpegExifOrientationFromBytes(bytes: Uint8Array): number {
  try {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.byteLength < 4 || view.getUint16(0, false) !== 0xffd8) return 1;

    let offset = 2;
    while (offset + 4 <= view.byteLength) {
      if (bytes[offset] !== 0xff) break;
      while (offset < view.byteLength && bytes[offset] === 0xff) {
        offset++;
      }
      if (offset >= view.byteLength) break;
      const marker = bytes[offset++];
      if (marker === 0xd9 || marker === 0xda) break;
      if (offset + 2 > view.byteLength) break;
      const segLen = view.getUint16(offset, false);
      if (segLen < 2 || offset + segLen > view.byteLength) break;

      if (marker === 0xe1 && segLen >= 16) {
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

function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode uploaded image'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: 'image/png' | 'image/jpeg',
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to encode image'));
      },
      mimeType,
      quality
    );
  });
}

async function prepareFullQualityUploadBlob(file: File): Promise<{
  blob: Blob;
  contentType: 'image/jpeg' | 'image/png' | 'image/webp';
  ext: 'jpg' | 'png' | 'webp';
}> {
  // Verify the file is a valid decodable image before uploading
  const img = await loadImageFromBlob(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  const isJpeg = file.type === 'image/jpeg' || file.type === 'image/jpg';
  const isPng = file.type === 'image/png';
  const isWebp = file.type === 'image/webp';

  // Keep PNG and WebP files completely untouched at full original quality when under 25 MiB
  if (isPng && file.size <= MAX_STORAGE_IMAGE_BYTES) {
    return { blob: file, contentType: 'image/png', ext: 'png' };
  }
  if (isWebp && file.size <= MAX_STORAGE_IMAGE_BYTES) {
    return { blob: file, contentType: 'image/webp', ext: 'webp' };
  }

  // Keep JPEGs completely untouched unless EXIF orientation needs baking (PDF viewers ignore EXIF rotation)
  if (isJpeg && file.size <= MAX_STORAGE_IMAGE_BYTES) {
    const headBuf = await file.slice(0, 98304).arrayBuffer();
    const orientation = getJpegExifOrientationFromBytes(new Uint8Array(headBuf));
    if (orientation === 1) {
      return { blob: file, contentType: 'image/jpeg', ext: 'jpg' };
    }
  }

  // Normalize non-JPEG/PNG/WebP formats, EXIF-rotated JPEGs, or >10 MiB files
  const maxDim = file.size > MAX_STORAGE_IMAGE_BYTES ? 4096 : Math.max(srcW, srcH);
  const ratio = Math.min(maxDim / srcW, maxDim / srcH, 1);
  const targetW = Math.max(1, Math.round(srcW * ratio));
  const targetH = Math.max(1, Math.round(srcH * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  const preferPng = isPng || file.type === 'image/svg+xml' || file.type === 'image/gif';
  if (!preferPng) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  try {
    if (preferPng) {
      const pngBlob = await canvasToBlob(canvas, 'image/png');
      if (pngBlob.size <= MAX_STORAGE_IMAGE_BYTES) {
        return { blob: pngBlob, contentType: 'image/png', ext: 'png' };
      }
    }
    const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', 0.94);
    if (jpegBlob.size <= MAX_STORAGE_IMAGE_BYTES) {
      return { blob: jpegBlob, contentType: 'image/jpeg', ext: 'jpg' };
    }
    const smallerJpeg = await canvasToBlob(canvas, 'image/jpeg', 0.86);
    return { blob: smallerJpeg, contentType: 'image/jpeg', ext: 'jpg' };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function uploadCalendarPhoto(
  calendarId: string,
  slotId: number,
  file: File,
  onProgress?: (percent: number) => void
): Promise<{ imageUrl: string; storagePath: string }> {
  onProgress?.(0);
  const safeSlotId = Math.max(0, Math.min(11, Math.round(slotId)));
  const { blob, contentType } = await prepareFullQualityUploadBlob(file);
  const storagePath = `calendars/${calendarId}/photos/${safeSlotId}`;
  const storageRef = ref(storage, storagePath);

  await new Promise<void>((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, blob, {
      contentType,
      cacheControl: 'public, max-age=31536000',
    });
    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          const pct = Math.min(
            99,
            Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
          );
          onProgress?.(pct);
        }
      },
      (err) => reject(err),
      () => {
        onProgress?.(100);
        resolve();
      }
    );
  });

  const imageUrl = await getDownloadURL(storageRef);
  rememberSessionBlob(imageUrl, blob);
  return { imageUrl, storagePath };
}

export async function deleteCalendarPhoto(
  storagePath: string | null | undefined
): Promise<void> {
  if (!storagePath) return;
  try {
    await deleteObject(ref(storage, storagePath));
  } catch (err) {
    const code = (err as { code?: string } | undefined)?.code;
    if (code !== 'storage/object-not-found') {
      console.warn('Could not delete old photo from Storage:', err);
    }
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image blob'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Fetches a Cloud Storage photo as a full-quality data URL for direct PDF embedding.
 * Uses the in-memory session Blob cache first, then Firebase Storage SDK getBlob(),
 * with a CORS fetch fallback.
 */
export async function fetchPhotoAsDataUrl(
  imageUrl: string,
  storagePath?: string | null
): Promise<string> {
  const cached = sessionBlobCache.get(imageUrl);
  if (cached) {
    return blobToDataUrl(cached);
  }

  let blob: Blob | null = null;
  if (storagePath) {
    try {
      blob = await getBlob(ref(storage, storagePath));
    } catch {
      blob = null;
    }
  }

  if (!blob) {
    const res = await fetch(imageUrl, { mode: 'cors' });
    if (!res.ok) {
      throw new Error(`Failed to fetch photo from Storage (${res.status})`);
    }
    blob = await res.blob();
  }

  rememberSessionBlob(imageUrl, blob);
  return blobToDataUrl(blob);
}
