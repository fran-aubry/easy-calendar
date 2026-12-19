export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export interface LanguageOption {
  code: string;
  label: string;
}

export const CALENDAR_LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English' },
  { code: 'pt-PT', label: 'Português (Portugal)' },
  { code: 'es', label: 'Español (Spanish)' },
  { code: 'fr', label: 'Français (French)' },
  { code: 'de', label: 'Deutsch (German)' },
  { code: 'it', label: 'Italiano (Italian)' },
  { code: 'nl', label: 'Nederlands (Dutch)' },
  { code: 'pl', label: 'Polski (Polish)' },
  { code: 'sv', label: 'Svenska (Swedish)' },
  { code: 'da', label: 'Dansk (Danish)' },
  { code: 'nb', label: 'Norsk (Norwegian)' },
  { code: 'fi', label: 'Suomi (Finnish)' },
  { code: 'cs', label: 'Čeština (Czech)' },
  { code: 'sk', label: 'Slovenčina (Slovak)' },
  { code: 'hu', label: 'Magyar (Hungarian)' },
  { code: 'ro', label: 'Română (Romanian)' },
  { code: 'hr', label: 'Hrvatski (Croatian)' },
  { code: 'ca', label: 'Català (Catalan)' },
  { code: 'tr', label: 'Türkçe (Turkish)' },
  { code: 'el', label: 'Ελληνικά (Greek)' },
  { code: 'uk', label: 'Українська (Ukrainian)' },
  { code: 'ru', label: 'Русский (Russian)' },
  { code: 'ja', label: '日本語 (Japanese)' },
  { code: 'ko', label: '한국어 (Korean)' },
  { code: 'zh-CN', label: '简体中文 (Chinese Simplified)' },
  { code: 'zh-TW', label: '繁體中文 (Chinese Traditional)' },
  { code: 'ar', label: 'العربية (Arabic)' },
  { code: 'he', label: 'עברית (Hebrew)' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'th', label: 'ไทย (Thai)' },
  { code: 'vi', label: 'Tiếng Việt (Vietnamese)' },
  { code: 'id', label: 'Bahasa Indonesia (Indonesian)' },
];

export interface CalendarCell {
  day: number | null;
  dayOfWeek: number; // 0 = Sun, 6 = Sat
  isWeekend: boolean;
}

function capitalizeFirst(value: string, locale: string): string {
  if (!value) return value;
  const first = value.charAt(0).toLocaleUpperCase(locale);
  return first + value.slice(1);
}

function normalizeLocale(locale: string): string {
  if (!locale) return 'en';
  if (locale.toLowerCase() === 'pt') return 'pt-PT';
  return locale;
}

export function getMonthNames(locale = 'en'): string[] {
  const safeLocale = normalizeLocale(locale);
  try {
    const fmt = new Intl.DateTimeFormat(safeLocale, { month: 'long' });
    return Array.from({ length: 12 }, (_, idx) =>
      capitalizeFirst(fmt.format(new Date(2025, idx, 15)), safeLocale)
    );
  } catch {
    return [...MONTH_NAMES];
  }
}

export function getMonthShortNames(locale = 'en'): string[] {
  const safeLocale = normalizeLocale(locale);
  try {
    const fmt = new Intl.DateTimeFormat(safeLocale, { month: 'short' });
    return Array.from({ length: 12 }, (_, idx) =>
      capitalizeFirst(fmt.format(new Date(2025, idx, 15)).replace(/\.$/, ''), safeLocale)
    );
  } catch {
    return [...MONTH_SHORT];
  }
}

export function getWeekdayLabels(weekStartsOn: 0 | 1, locale = 'en'): string[] {
  const safeLocale = normalizeLocale(locale);
  try {
    const fmt = new Intl.DateTimeFormat(safeLocale, { weekday: 'short' });
    // 2025-01-05 is a Sunday; 2025-01-06 is a Monday
    const startDay = weekStartsOn === 0 ? 5 : 6;
    return Array.from({ length: 7 }, (_, i) => {
      const raw = fmt.format(new Date(2025, 0, startDay + i)).replace(/\.$/, '');
      return capitalizeFirst(raw, safeLocale);
    });
  } catch {
    return weekStartsOn === 0
      ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
      : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  }
}

export function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function isWeekendColumn(colIndex: number, weekStartsOn: 0 | 1): boolean {
  if (weekStartsOn === 0) {
    return colIndex === 0 || colIndex === 6;
  }
  return colIndex === 5 || colIndex === 6;
}

export function buildMonthGrid(
  year: number,
  monthIndex: number,
  weekStartsOn: 0 | 1
): { cells: CalendarCell[]; rowCount: number } {
  const totalDays = getDaysInMonth(year, monthIndex);
  const firstDayOfWeek = new Date(year, monthIndex, 1).getDay(); // 0..6 (Sun..Sat)
  const leadingEmpty =
    weekStartsOn === 0 ? firstDayOfWeek : (firstDayOfWeek + 6) % 7;

  const totalSlots = leadingEmpty + totalDays;
  const rowCount = Math.ceil(totalSlots / 7);
  const cellCount = rowCount * 7;

  const cells: CalendarCell[] = [];
  for (let i = 0; i < cellCount; i++) {
    const dayNum = i - leadingEmpty + 1;
    const dayOfWeek = weekStartsOn === 0 ? i % 7 : (i + 1) % 7;
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    if (dayNum < 1 || dayNum > totalDays) {
      cells.push({ day: null, dayOfWeek, isWeekend });
    } else {
      cells.push({ day: dayNum, dayOfWeek, isWeekend });
    }
  }

  return { cells, rowCount };
}
