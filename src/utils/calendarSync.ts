import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type FirestoreError,
} from 'firebase/firestore';
import { db } from '../firebase';
import type {
  CalendarSettings,
  MonthSlot,
  PersonalDate,
  PersonalDateAccent,
  PersonalDateIcon,
  TextAlign,
} from '../types/calendar';
import { isValidPersonalDateIcon } from './dateIcons';
import { sanitizePageColors } from './pageColors';
import { clampMargin, createDefaultState, createEmptyMonths, STORAGE_KEY } from './storage';

export type SharedCalendarSettings = Omit<CalendarSettings, 'theme'>;

export type SyncStatus = 'loading' | 'saving' | 'synced' | 'offline' | 'error';

const THEME_STORAGE_KEY = 'easy_calendar_theme_v1';

export function loadThemePreference(): 'light' | 'dark' {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    // Fallback to legacy state theme if present
    const legacy = window.localStorage.getItem(STORAGE_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy) as { settings?: { theme?: unknown } };
      if (parsed?.settings?.theme === 'dark') return 'dark';
    }
  } catch {
    // ignore storage errors
  }
  return 'light';
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore storage errors
  }
}

export function createDefaultSharedSettings(): SharedCalendarSettings {
  const { theme: _theme, ...shared } = createDefaultState().settings;
  return shared;
}

export function sanitizeSharedSettings(
  raw?: Partial<SharedCalendarSettings> | null
): SharedCalendarSettings {
  const defaults = createDefaultSharedSettings();
  if (!raw || typeof raw !== 'object') return defaults;

  const yearRaw = typeof raw.year === 'number' && Number.isFinite(raw.year)
    ? Math.round(raw.year)
    : defaults.year;
  const year = Math.max(1970, Math.min(2100, yearRaw));

  const countryCode =
    typeof raw.countryCode === 'string' && raw.countryCode.trim().length >= 2
      ? raw.countryCode.trim().slice(0, 10)
      : defaults.countryCode;

  const rawLanguage =
    typeof raw.language === 'string' && raw.language.trim().length >= 2
      ? raw.language.trim().slice(0, 16)
      : defaults.language;
  const language = rawLanguage.toLowerCase() === 'pt' ? 'pt-PT' : rawLanguage;

  const weekStartsOn: 0 | 1 = raw.weekStartsOn === 0 ? 0 : raw.weekStartsOn === 1 ? 1 : defaults.weekStartsOn;

  const sanitizeFont = (val: unknown, fallback: string) =>
    typeof val === 'string' && val.trim().length >= 1
      ? val.trim().slice(0, 80)
      : fallback;

  const editionTitle =
    typeof raw.editionTitle === 'string'
      ? raw.editionTitle.slice(0, 64)
      : defaults.editionTitle;

  return {
    year,
    countryCode,
    language,
    includeObservances:
      typeof raw.includeObservances === 'boolean'
        ? raw.includeObservances
        : defaults.includeObservances,
    weekStartsOn,
    photoMarginMm: clampMargin(
      typeof raw.photoMarginMm === 'number' ? raw.photoMarginMm : defaults.photoMarginMm,
      defaults.photoMarginMm
    ),
    calendarMarginMm: clampMargin(
      typeof raw.calendarMarginMm === 'number' ? raw.calendarMarginMm : defaults.calendarMarginMm,
      defaults.calendarMarginMm
    ),
    showMarginGuides:
      typeof raw.showMarginGuides === 'boolean'
        ? raw.showMarginGuides
        : defaults.showMarginGuides,
    showMonthName:
      typeof raw.showMonthName === 'boolean'
        ? raw.showMonthName
        : defaults.showMonthName,
    showCalendarName:
      typeof raw.showCalendarName === 'boolean'
        ? raw.showCalendarName
        : defaults.showCalendarName,
    showPageNumber:
      typeof raw.showPageNumber === 'boolean'
        ? raw.showPageNumber
        : defaults.showPageNumber,
    showEmptyCellLines:
      typeof raw.showEmptyCellLines === 'boolean'
        ? raw.showEmptyCellLines
        : defaults.showEmptyCellLines,
    monthFont: sanitizeFont(raw.monthFont, defaults.monthFont),
    daysFont: sanitizeFont(raw.daysFont, defaults.daysFont),
    numbersFont: sanitizeFont(raw.numbersFont, defaults.numbersFont),
    weekdayAlign: (raw.weekdayAlign === 'center' || raw.weekdayAlign === 'right'
      ? raw.weekdayAlign
      : 'left') as TextAlign,
    colors: sanitizePageColors(raw.colors),
    editionTitle,
  };
}

const STORAGE_URL_BUCKET_PREFIX =
  'https://firebasestorage.googleapis.com/v0/b/easy-calendar-atelier.firebasestorage.app/o/';
const STORAGE_PATH_PATTERN =
  /^calendars\/[A-Za-z0-9_-]{12,48}\/photos\/(([0-9]|10|11)|[A-Za-z0-9_-]{8,64}\.(jpg|jpeg|png|webp))$/;

function sanitizeImageDataUrl(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  if (val.length < 23 || val.length > 850_000) return null;
  if (
    val.startsWith('data:image/jpeg;base64,') ||
    val.startsWith('data:image/png;base64,') ||
    val.startsWith('data:image/webp;base64,')
  ) {
    return val;
  }
  return null;
}

function sanitizeStorageImage(
  calendarId: string,
  rawUrl: unknown,
  rawPath: unknown
): { imageUrl: string | null; storagePath: string | null } {
  if (typeof rawUrl !== 'string' || typeof rawPath !== 'string') {
    return { imageUrl: null, storagePath: null };
  }
  if (rawUrl.length < 1 || rawUrl.length > 2048 || rawPath.length > 200) {
    return { imageUrl: null, storagePath: null };
  }
  const expectedPathPrefix = `calendars/${calendarId}/photos/`;
  const expectedUrlPrefix = `${STORAGE_URL_BUCKET_PREFIX}calendars%2F${calendarId}%2Fphotos%2F`;
  if (
    rawPath.startsWith(expectedPathPrefix) &&
    STORAGE_PATH_PATTERN.test(rawPath) &&
    rawUrl.startsWith(expectedUrlPrefix)
  ) {
    return { imageUrl: rawUrl, storagePath: rawPath };
  }
  return { imageUrl: null, storagePath: null };
}

function sanitizeMonthDoc(
  calendarId: string,
  monthIndex: number,
  raw?: Record<string, unknown> | null
): MonthSlot {
  const safeIndex = Math.max(0, Math.min(11, Math.round(monthIndex)));
  const { imageUrl, storagePath } = sanitizeStorageImage(
    calendarId,
    raw?.imageUrl,
    raw?.storagePath
  );
  return {
    monthIndex: safeIndex,
    imageDataUrl: imageUrl ? null : sanitizeImageDataUrl(raw?.imageDataUrl),
    imageUrl,
    storagePath,
    fileName:
      typeof raw?.fileName === 'string' && raw.fileName.length > 0
        ? raw.fileName.slice(0, 200)
        : undefined,
    fit: raw?.fit === 'contain' ? 'contain' : 'cover',
    focalPoint:
      raw?.focalPoint === 'top' || raw?.focalPoint === 'bottom'
        ? raw.focalPoint
        : 'center',
    caption: typeof raw?.caption === 'string' ? raw.caption.slice(0, 200) : '',
  };
}

function toMonthFirestorePayload(calendarId: string, slot: MonthSlot) {
  const { imageUrl, storagePath } = sanitizeStorageImage(
    calendarId,
    slot.imageUrl,
    slot.storagePath
  );
  return {
    monthIndex: Math.max(0, Math.min(11, Math.round(slot.monthIndex))),
    imageDataUrl: imageUrl ? null : sanitizeImageDataUrl(slot.imageDataUrl),
    imageUrl,
    storagePath,
    fileName:
      typeof slot.fileName === 'string' && slot.fileName.length > 0
        ? slot.fileName.slice(0, 200)
        : null,
    fit: slot.fit === 'contain' ? 'contain' : 'cover',
    focalPoint:
      slot.focalPoint === 'top' || slot.focalPoint === 'bottom'
        ? slot.focalPoint
        : 'center',
    caption: typeof slot.caption === 'string' ? slot.caption.slice(0, 200) : '',
    updatedAt: serverTimestamp(),
  };
}

function sanitizeAccent(val: unknown): PersonalDateAccent {
  if (val === 'terracotta' || val === 'burgundy') return val;
  return 'pine';
}

function sanitizeIcon(val: unknown): PersonalDateIcon | null {
  return isValidPersonalDateIcon(val) ? val : null;
}

function sanitizePersonalDate(id: string, raw?: Record<string, unknown> | null): PersonalDate | null {
  if (!raw || typeof raw.title !== 'string') return null;
  const title = raw.title.trim().slice(0, 100);
  if (!title) return null;
  const month = typeof raw.month === 'number' ? Math.round(raw.month) : -1;
  const day = typeof raw.day === 'number' ? Math.round(raw.day) : -1;
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  return {
    id,
    month,
    day,
    title,
    accent: sanitizeAccent(raw.accent),
    icon: sanitizeIcon(raw.icon),
  };
}

export async function ensureCalendarInitialized(
  calendarId: string,
  seed?: {
    settings?: SharedCalendarSettings;
    months?: MonthSlot[];
    personalDates?: PersonalDate[];
  }
): Promise<{ created: boolean }> {
  const calRef = doc(db, 'calendars', calendarId);
  const existing = await getDoc(calRef);
  if (existing.exists()) {
    return { created: false };
  }

  const batch = writeBatch(db);
  batch.set(calRef, {
    schemaVersion: 1,
    settings: sanitizeSharedSettings(seed?.settings),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (seed?.months) {
    for (const slot of seed.months) {
      if (slot.imageUrl || slot.imageDataUrl || slot.caption.trim()) {
        const mRef = doc(db, 'calendars', calendarId, 'months', String(slot.monthIndex));
        batch.set(mRef, toMonthFirestorePayload(calendarId, slot));
      }
    }
  }

  if (seed?.personalDates) {
    for (const pd of seed.personalDates) {
      const safeTitle = pd.title.trim().slice(0, 100);
      if (!safeTitle) continue;
      const safeId = /^[A-Za-z0-9_-]{4,64}$/.test(pd.id)
        ? pd.id
        : `pd-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const pdRef = doc(db, 'calendars', calendarId, 'personalDates', safeId);
      batch.set(pdRef, {
        id: safeId,
        month: Math.max(0, Math.min(11, Math.round(pd.month))),
        day: Math.max(1, Math.min(31, Math.round(pd.day))),
        title: safeTitle,
        accent: sanitizeAccent(pd.accent),
        icon: sanitizeIcon(pd.icon),
        createdAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
    return { created: true };
  } catch (err) {
    // Handle race condition if another collaborator created the calendar at the exact same moment
    const recheck = await getDoc(calRef);
    if (recheck.exists()) {
      return { created: false };
    }
    throw err;
  }
}

export async function saveCalendarSettingsRemote(
  calendarId: string,
  settings: SharedCalendarSettings
): Promise<void> {
  const calRef = doc(db, 'calendars', calendarId);
  const sanitized = sanitizeSharedSettings(settings);
  try {
    await updateDoc(calRef, {
      settings: sanitized,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    const code = (err as FirestoreError | undefined)?.code;
    if (code === 'not-found') {
      await setDoc(calRef, {
        schemaVersion: 1,
        settings: sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }
    throw err;
  }
}

export async function saveMonthSlotRemote(
  calendarId: string,
  slot: MonthSlot
): Promise<void> {
  const mRef = doc(db, 'calendars', calendarId, 'months', String(slot.monthIndex));
  await setDoc(mRef, toMonthFirestorePayload(calendarId, slot));
}

export async function saveMonthSlotsBatchRemote(
  calendarId: string,
  slots: MonthSlot[]
): Promise<void> {
  if (slots.length === 0) return;
  const batch = writeBatch(db);
  for (const slot of slots) {
    const mRef = doc(db, 'calendars', calendarId, 'months', String(slot.monthIndex));
    batch.set(mRef, toMonthFirestorePayload(calendarId, slot));
  }
  await batch.commit();
}

export async function addPersonalDateRemote(
  calendarId: string,
  date: PersonalDate
): Promise<void> {
  const safeTitle = date.title.trim().slice(0, 100);
  if (!safeTitle) return;
  const pdRef = doc(db, 'calendars', calendarId, 'personalDates', date.id);
  await setDoc(pdRef, {
    id: date.id,
    month: Math.max(0, Math.min(11, Math.round(date.month))),
    day: Math.max(1, Math.min(31, Math.round(date.day))),
    title: safeTitle,
    accent: sanitizeAccent(date.accent),
    icon: sanitizeIcon(date.icon),
    createdAt: serverTimestamp(),
  });
}

export async function updatePersonalDateRemote(
  calendarId: string,
  date: PersonalDate
): Promise<void> {
  const safeTitle = date.title.trim().slice(0, 100);
  if (!safeTitle) return;
  const pdRef = doc(db, 'calendars', calendarId, 'personalDates', date.id);
  await updateDoc(pdRef, {
    month: Math.max(0, Math.min(11, Math.round(date.month))),
    day: Math.max(1, Math.min(31, Math.round(date.day))),
    title: safeTitle,
    accent: sanitizeAccent(date.accent),
    icon: sanitizeIcon(date.icon),
  });
}

export async function removePersonalDateRemote(
  calendarId: string,
  dateId: string
): Promise<void> {
  const pdRef = doc(db, 'calendars', calendarId, 'personalDates', dateId);
  await deleteDoc(pdRef);
}

export async function resetCalendarRemote(
  calendarId: string,
  defaultSettings: SharedCalendarSettings,
  existingPersonalDateIds: string[]
): Promise<void> {
  const calRef = doc(db, 'calendars', calendarId);
  const existing = await getDoc(calRef);
  const batch = writeBatch(db);
  const sanitized = sanitizeSharedSettings(defaultSettings);

  if (existing.exists()) {
    batch.update(calRef, {
      settings: sanitized,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(calRef, {
      schemaVersion: 1,
      settings: sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const emptyMonths = createEmptyMonths();
  for (const slot of emptyMonths) {
    const mRef = doc(db, 'calendars', calendarId, 'months', String(slot.monthIndex));
    batch.set(mRef, toMonthFirestorePayload(calendarId, slot));
  }

  for (const id of existingPersonalDateIds) {
    const pdRef = doc(db, 'calendars', calendarId, 'personalDates', id);
    batch.delete(pdRef);
  }

  await batch.commit();
}

export interface CalendarSubscriptionCallbacks {
  onSettings: (
    settings: SharedCalendarSettings,
    meta: { exists: boolean; hasPendingWrites: boolean; fromCache: boolean }
  ) => void;
  onMonths: (
    months: MonthSlot[],
    meta: { hasPendingWrites: boolean; fromCache: boolean }
  ) => void;
  onPersonalDates: (
    dates: PersonalDate[],
    meta: { hasPendingWrites: boolean; fromCache: boolean }
  ) => void;
  onError: (err: FirestoreError) => void;
}

export function subscribeToCalendar(
  calendarId: string,
  callbacks: CalendarSubscriptionCallbacks
): () => void {
  const calRef = doc(db, 'calendars', calendarId);
  const monthsRef = collection(db, 'calendars', calendarId, 'months');
  const datesRef = collection(db, 'calendars', calendarId, 'personalDates');

  const unsubCal = onSnapshot(
    calRef,
    (snap) => {
      if (!snap.exists()) {
        callbacks.onSettings(createDefaultSharedSettings(), {
          exists: false,
          hasPendingWrites: snap.metadata.hasPendingWrites,
          fromCache: snap.metadata.fromCache,
        });
        return;
      }
      const data = snap.data() as { settings?: Partial<SharedCalendarSettings> };
      callbacks.onSettings(sanitizeSharedSettings(data.settings), {
        exists: true,
        hasPendingWrites: snap.metadata.hasPendingWrites,
        fromCache: snap.metadata.fromCache,
      });
    },
    (err) => callbacks.onError(err)
  );

  const unsubMonths = onSnapshot(
    monthsRef,
    (snap) => {
      const next = createEmptyMonths();
      snap.forEach((docSnap) => {
        const idx = Number(docSnap.id);
        if (Number.isInteger(idx) && idx >= 0 && idx <= 11) {
          next[idx] = sanitizeMonthDoc(calendarId, idx, docSnap.data() as Record<string, unknown>);
        }
      });
      callbacks.onMonths(next, {
        hasPendingWrites: snap.metadata.hasPendingWrites,
        fromCache: snap.metadata.fromCache,
      });
    },
    (err) => callbacks.onError(err)
  );

  const unsubDates = onSnapshot(
    datesRef,
    (snap) => {
      const list: PersonalDate[] = [];
      snap.forEach((docSnap) => {
        const parsed = sanitizePersonalDate(
          docSnap.id,
          docSnap.data() as Record<string, unknown>
        );
        if (parsed) list.push(parsed);
      });
      list.sort((a, b) => a.month - b.month || a.day - b.day || a.title.localeCompare(b.title));
      callbacks.onPersonalDates(list, {
        hasPendingWrites: snap.metadata.hasPendingWrites,
        fromCache: snap.metadata.fromCache,
      });
    },
    (err) => callbacks.onError(err)
  );

  return () => {
    unsubCal();
    unsubMonths();
    unsubDates();
  };
}
