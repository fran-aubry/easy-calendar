import type { CalendarSettings, CalendarState, MonthSlot } from '../types/calendar';
import { getDefaultWeekStartForCountry, inferInitialCountry } from './holidays';
import { resizeDataUrl } from './imageProcessor';
import { DEFAULT_PAGE_COLORS, sanitizePageColors } from './pageColors';

export const STORAGE_KEY = 'botanical_atelier_calendar_v1';
export const DEFAULT_PHOTO_MARGIN_MM = 0;
export const DEFAULT_CALENDAR_MARGIN_MM = 12;

export function createEmptyMonths(): MonthSlot[] {
  return Array.from({ length: 12 }, (_, idx) => ({
    monthIndex: idx,
    imageDataUrl: null,
    imageUrl: null,
    storagePath: null,
    fileName: undefined,
    fit: 'cover',
    focalPoint: 'center',
    caption: '',
  }));
}

export function createDefaultState(): CalendarState {
  const now = new Date();
  // Default to upcoming year when in Nov/Dec, otherwise current year
  const defaultYear = now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getFullYear();
  const countryCode = inferInitialCountry();
  const weekStartsOn = getDefaultWeekStartForCountry(countryCode);

  return {
    settings: {
      year: defaultYear,
      countryCode,
      language: 'en',
      includeObservances: true,
      weekStartsOn,
      photoMarginMm: DEFAULT_PHOTO_MARGIN_MM,
      calendarMarginMm: DEFAULT_CALENDAR_MARGIN_MM,
      showMarginGuides: true,
      showMonthName: true,
      showCalendarName: true,
      showPageNumber: true,
      showEmptyCellLines: true,
      monthFont: 'Fraunces',
      daysFont: 'Plus Jakarta Sans',
      numbersFont: 'Plus Jakarta Sans',
      weekdayAlign: 'left',
      colors: { ...DEFAULT_PAGE_COLORS },
      editionTitle: '',
      theme: 'light',
    },
    months: createEmptyMonths(),
    personalDates: [],
  };
}

export function loadCalendarState(): CalendarState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();

    const parsed = JSON.parse(raw) as Partial<CalendarState>;
    const defaults = createDefaultState();

    const months: MonthSlot[] = Array.from({ length: 12 }, (_, idx) => {
      const saved = parsed.months?.[idx];
      return {
        monthIndex: idx,
        imageDataUrl: typeof saved?.imageDataUrl === 'string' ? saved.imageDataUrl : null,
        fileName: typeof saved?.fileName === 'string' ? saved.fileName : undefined,
        fit: saved?.fit === 'contain' ? 'contain' : 'cover',
        focalPoint:
          saved?.focalPoint === 'top' || saved?.focalPoint === 'bottom'
            ? saved.focalPoint
            : 'center',
        caption: typeof saved?.caption === 'string' ? saved.caption : '',
      };
    });

    const personalDates = Array.isArray(parsed.personalDates)
      ? parsed.personalDates.filter(
          (d) =>
            d &&
            typeof d.id === 'string' &&
            typeof d.title === 'string' &&
            typeof d.month === 'number' &&
            typeof d.day === 'number'
        )
      : [];

    const savedSettings = (parsed.settings || {}) as Partial<CalendarSettings> & {
      marginMm?: number;
    };
    const { marginMm: legacyMarginMm, ...restSavedSettings } = savedSettings;

    return {
      settings: {
        ...defaults.settings,
        ...restSavedSettings,
        editionTitle:
          savedSettings.editionTitle === 'Botanical Atelier Edition'
            ? ''
            : (savedSettings.editionTitle ?? defaults.settings.editionTitle),
        language:
          typeof savedSettings.language === 'string' && savedSettings.language
            ? savedSettings.language
            : defaults.settings.language,
        showMonthName:
          typeof savedSettings.showMonthName === 'boolean'
            ? savedSettings.showMonthName
            : defaults.settings.showMonthName,
        showCalendarName:
          typeof savedSettings.showCalendarName === 'boolean'
            ? savedSettings.showCalendarName
            : defaults.settings.showCalendarName,
        showPageNumber:
          typeof savedSettings.showPageNumber === 'boolean'
            ? savedSettings.showPageNumber
            : defaults.settings.showPageNumber,
        showEmptyCellLines:
          typeof savedSettings.showEmptyCellLines === 'boolean'
            ? savedSettings.showEmptyCellLines
            : defaults.settings.showEmptyCellLines,
        monthFont:
          typeof savedSettings.monthFont === 'string' && savedSettings.monthFont.trim()
            ? savedSettings.monthFont
            : defaults.settings.monthFont,
        daysFont:
          typeof savedSettings.daysFont === 'string' && savedSettings.daysFont.trim()
            ? savedSettings.daysFont
            : defaults.settings.daysFont,
        numbersFont:
          typeof savedSettings.numbersFont === 'string' && savedSettings.numbersFont.trim()
            ? savedSettings.numbersFont
            : defaults.settings.numbersFont,
        weekdayAlign:
          savedSettings.weekdayAlign === 'center' || savedSettings.weekdayAlign === 'right'
            ? savedSettings.weekdayAlign
            : 'left',
        photoMarginMm: clampMargin(
          savedSettings.photoMarginMm ?? DEFAULT_PHOTO_MARGIN_MM,
          DEFAULT_PHOTO_MARGIN_MM
        ),
        calendarMarginMm: clampMargin(
          savedSettings.calendarMarginMm ?? legacyMarginMm ?? DEFAULT_CALENDAR_MARGIN_MM,
          DEFAULT_CALENDAR_MARGIN_MM
        ),
        colors: sanitizePageColors(savedSettings.colors),
      },
      months,
      personalDates,
    };
  } catch (err) {
    console.warn('Failed to parse saved calendar state, resetting:', err);
    return createDefaultState();
  }
}

export function clampMargin(val: number, fallback = DEFAULT_CALENDAR_MARGIN_MM): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.max(0, Math.min(30, Math.round(val)));
}

export interface SaveResult {
  saved: boolean;
  bytes: number;
  recompressed?: boolean;
  error?: string;
}

export function saveCalendarStateSync(state: CalendarState): SaveResult {
  const serialized = JSON.stringify(state);
  try {
    window.localStorage.setItem(STORAGE_KEY, serialized);
    return { saved: true, bytes: serialized.length * 2 };
  } catch (err) {
    return {
      saved: false,
      bytes: serialized.length * 2,
      error: err instanceof Error ? err.message : 'Storage quota exceeded',
    };
  }
}

/**
 * If localStorage quota is ever exceeded with 12 complex images,
 * gracefully re-compresses stored images slightly so all 12 stay persisted in localStorage.
 */
export async function saveCalendarStateWithFallback(
  state: CalendarState
): Promise<{ result: SaveResult; adjustedState?: CalendarState }> {
  const firstTry = saveCalendarStateSync(state);
  if (firstTry.saved) {
    return { result: firstTry };
  }

  // Re-compress images gently to fit inside ~4.2MB localStorage budget
  try {
    const compactMonths = await Promise.all(
      state.months.map(async (slot) => {
        if (!slot.imageDataUrl) return slot;
        const smaller = await resizeDataUrl(slot.imageDataUrl, 900, 720, 0.65);
        return { ...slot, imageDataUrl: smaller };
      })
    );
    const adjusted: CalendarState = { ...state, months: compactMonths };
    const retry = saveCalendarStateSync(adjusted);
    return {
      result: { ...retry, recompressed: retry.saved },
      adjustedState: retry.saved ? adjusted : undefined,
    };
  } catch (err) {
    return {
      result: {
        saved: false,
        bytes: firstTry.bytes,
        error: err instanceof Error ? err.message : 'Could not fit state in localStorage',
      },
    };
  }
}
