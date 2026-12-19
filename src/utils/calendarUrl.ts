import type { StudioView } from '../types/calendar';

const CALENDAR_PATH_PREFIX = '/c/';
const CALENDAR_ID_REGEX = /^[A-Za-z0-9_-]{12,48}$/;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
const RECENT_CALENDARS_KEY = 'easy_calendar_recent_v1';

const VIEW_TO_SLUG: Record<StudioView, string> = {
  grid: 'months',
  preview: 'preview',
  colors: 'colors',
  fonts: 'fonts',
  dates: 'dates',
};

const SLUG_TO_VIEW: Record<string, StudioView> = {
  months: 'grid',
  grid: 'grid',
  preview: 'preview',
  colors: 'colors',
  fonts: 'fonts',
  dates: 'dates',
};

export interface RecentCalendarEntry {
  id: string;
  title: string;
  year: number;
  lastVisitedAt: number;
}

export interface ParsedCalendarRoute {
  calendarId: string;
  view: StudioView;
  hasExplicitView: boolean;
}

/**
 * Generates a 21-character cryptographically random URL-safe calendar ID (~126 bits of entropy).
 */
export function generateCalendarId(length = 21): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let id = '';
  for (let i = 0; i < length; i++) {
    id += ALPHABET[bytes[i] & 63];
  }
  return id;
}

export function isValidCalendarId(id: string | null | undefined): id is string {
  return typeof id === 'string' && CALENDAR_ID_REGEX.test(id);
}

export function parseCalendarRouteFromPath(pathname: string): ParsedCalendarRoute | null {
  const match = pathname.match(/^\/c\/([A-Za-z0-9_-]{12,48})(?:\/([^/]+))?\/?$/);
  if (!match) return null;
  const calendarId = match[1];
  const rawSlug = match[2]?.toLowerCase();
  if (rawSlug && rawSlug in SLUG_TO_VIEW) {
    return {
      calendarId,
      view: SLUG_TO_VIEW[rawSlug],
      hasExplicitView: rawSlug === VIEW_TO_SLUG[SLUG_TO_VIEW[rawSlug]],
    };
  }
  return {
    calendarId,
    view: 'grid',
    hasExplicitView: false,
  };
}

export function parseCalendarIdFromPath(pathname: string): string | null {
  return parseCalendarRouteFromPath(pathname)?.calendarId ?? null;
}

export function getCalendarPath(calendarId: string, view: StudioView = 'grid'): string {
  return `${CALENDAR_PATH_PREFIX}${calendarId}/${VIEW_TO_SLUG[view]}`;
}

export function getCalendarShareUrl(calendarId: string, view: StudioView = 'grid'): string {
  if (typeof window === 'undefined') return getCalendarPath(calendarId, view);
  return `${window.location.origin}${getCalendarPath(calendarId, view)}`;
}

export function navigateToCalendar(
  calendarId: string,
  view: StudioView = 'grid',
  replace = false
): void {
  const targetPath = getCalendarPath(calendarId, view);
  if (window.location.pathname === targetPath) return;
  if (replace) {
    window.history.replaceState({ calendarId, view }, '', targetPath);
  } else {
    window.history.pushState({ calendarId, view }, '', targetPath);
  }
}

export function loadRecentCalendars(): RecentCalendarEntry[] {
  try {
    const raw = window.localStorage.getItem(RECENT_CALENDARS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RecentCalendarEntry =>
          Boolean(item) &&
          isValidCalendarId(item.id) &&
          typeof item.year === 'number' &&
          typeof item.lastVisitedAt === 'number'
      )
      .slice(0, 8);
  } catch {
    return [];
  }
}

export function recordRecentCalendar(entry: {
  id: string;
  title: string;
  year: number;
}): RecentCalendarEntry[] {
  const existing = loadRecentCalendars().filter((item) => item.id !== entry.id);
  const next: RecentCalendarEntry[] = [
    {
      id: entry.id,
      title: entry.title.trim(),
      year: entry.year,
      lastVisitedAt: Date.now(),
    },
    ...existing,
  ].slice(0, 8);
  try {
    window.localStorage.setItem(RECENT_CALENDARS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}
