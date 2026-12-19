import Holidays from 'date-holidays';
import type { CountryOption, HolidayEntry } from '../types/calendar';

const SUNDAY_FIRST_COUNTRIES = new Set([
  'US',
  'CA',
  'JP',
  'BR',
  'MX',
  'IL',
  'PH',
  'TW',
  'KR',
  'SA',
  'ZA',
  'AU',
]);

let cachedCountries: CountryOption[] | null = null;

export function getCountriesList(): CountryOption[] {
  if (cachedCountries) return cachedCountries;
  const hd = new Holidays();
  const raw = hd.getCountries('en') || hd.getCountries() || {};
  cachedCountries = Object.entries(raw)
    .map(([code, name]) => ({ code, name: String(name) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return cachedCountries;
}

export function getCountryName(countryCode: string): string {
  const match = getCountriesList().find((c) => c.code === countryCode);
  return match ? match.name : countryCode;
}

export function getDefaultWeekStartForCountry(countryCode: string): 0 | 1 {
  return SUNDAY_FIRST_COUNTRIES.has(countryCode.toUpperCase()) ? 0 : 1;
}

export function inferInitialCountry(): string {
  try {
    const locale = navigator.language || 'en-US';
    const parts = locale.split('-');
    const region = parts[parts.length - 1]?.toUpperCase();
    if (region && region.length === 2) {
      const exists = getCountriesList().some((c) => c.code === region);
      if (exists) return region;
    }
  } catch {
    // ignore
  }
  return 'US';
}

export function dayKey(month: number, day: number): string {
  return `${month}-${day}`;
}

/**
 * Anonymous Gregorian algorithm (Meeus/Jones/Butcher) for Easter Sunday.
 */
function getEasterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31) - 1; // 0-indexed
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month, day);
}

function addDays(base: Date, offset: number): Date {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
}

function getFirstSundayOfMay(year: number): Date {
  const mayFirst = new Date(year, 4, 1);
  const dayOfWeek = mayFirst.getDay(); // 0 = Sunday
  const offset = dayOfWeek === 0 ? 0 : 7 - dayOfWeek;
  return new Date(year, 4, 1 + offset);
}

/**
 * Complete, authentic European Portuguese (PT-PT) & English calendar for Portugal:
 * all 13 national public holidays + widely celebrated Portuguese observances.
 */
function getPortugalHolidays(
  year: number,
  includeObservances: boolean,
  language: string
): HolidayEntry[] {
  const useEnglish = language.toLowerCase().startsWith('en');
  const t = (pt: string, en: string) => (useEnglish ? en : pt);

  const easter = getEasterSunday(year);
  const carnival = addDays(easter, -47);
  const palmSunday = addDays(easter, -7);
  const goodFriday = addDays(easter, -2);
  const corpusChristi = addDays(easter, 60);
  const mothersDay = getFirstSundayOfMay(year);

  const allEntries: HolidayEntry[] = [
    // Official National Public Holidays (13 Feriados Obrigatórios)
    { month: 0, day: 1, name: t('Ano Novo', "New Year's Day"), kind: 'public' },
    {
      month: goodFriday.getMonth(),
      day: goodFriday.getDate(),
      name: t('Sexta-Feira Santa', 'Good Friday'),
      kind: 'public',
    },
    {
      month: easter.getMonth(),
      day: easter.getDate(),
      name: t('Páscoa', 'Easter Sunday'),
      kind: 'public',
    },
    { month: 3, day: 25, name: t('Dia da Liberdade', 'Freedom Day'), kind: 'public' },
    { month: 4, day: 1, name: t('Dia do Trabalhador', 'Labour Day'), kind: 'public' },
    {
      month: corpusChristi.getMonth(),
      day: corpusChristi.getDate(),
      name: t('Corpo de Deus', 'Corpus Christi'),
      kind: 'public',
    },
    { month: 5, day: 10, name: t('Dia de Portugal', 'Portugal Day'), kind: 'public' },
    {
      month: 7,
      day: 15,
      name: t('Assunção de Nossa Senhora', 'Assumption of Mary'),
      kind: 'public',
    },
    {
      month: 9,
      day: 5,
      name: t('Implantação da República', 'Republic Day'),
      kind: 'public',
    },
    {
      month: 10,
      day: 1,
      name: t('Dia de Todos os Santos', "All Saints' Day"),
      kind: 'public',
    },
    {
      month: 11,
      day: 1,
      name: t('Restauração da Independência', 'Restoration of Independence'),
      kind: 'public',
    },
    {
      month: 11,
      day: 8,
      name: t('Imaculada Conceição', 'Immaculate Conception'),
      kind: 'public',
    },
    { month: 11, day: 25, name: t('Natal', 'Christmas Day'), kind: 'public' },

    // Portuguese Cultural Dates & Observances (European Portuguese — PT-PT)
    { month: 0, day: 6, name: t('Dia de Reis', 'Epiphany'), kind: 'observance' },
    { month: 1, day: 14, name: t('Dia dos Namorados', "Valentine's Day"), kind: 'observance' },
    {
      month: carnival.getMonth(),
      day: carnival.getDate(),
      name: t('Carnaval', 'Carnival'),
      kind: 'observance',
    },
    {
      month: 2,
      day: 8,
      name: t('Dia da Mulher', "International Women's Day"),
      kind: 'observance',
    },
    { month: 2, day: 19, name: t('Dia do Pai', "Father's Day"), kind: 'observance' },
    {
      month: palmSunday.getMonth(),
      day: palmSunday.getDate(),
      name: t('Domingo de Ramos', 'Palm Sunday'),
      kind: 'observance',
    },
    {
      month: mothersDay.getMonth(),
      day: mothersDay.getDate(),
      name: t('Dia da Mãe', "Mother's Day"),
      kind: 'observance',
    },
    {
      month: 5,
      day: 1,
      name: t('Dia da Criança', "Children's Day"),
      kind: 'observance',
    },
    {
      month: 5,
      day: 13,
      name: t('Dia de Santo António', "Saint Anthony's Day"),
      kind: 'observance',
    },
    {
      month: 5,
      day: 24,
      name: t('Dia de São João', "Saint John's Day"),
      kind: 'observance',
    },
    {
      month: 5,
      day: 29,
      name: t('Dia de São Pedro', "Saint Peter's Day"),
      kind: 'observance',
    },
    {
      month: 6,
      day: 26,
      name: t('Dia dos Avós', "Grandparents' Day"),
      kind: 'observance',
    },
    {
      month: 10,
      day: 2,
      name: t('Dia dos Fiéis Defuntos', "All Souls' Day"),
      kind: 'observance',
    },
    {
      month: 10,
      day: 11,
      name: t('Dia de São Martinho', "Saint Martin's Day"),
      kind: 'observance',
    },
    { month: 11, day: 24, name: t('Véspera de Natal', 'Christmas Eve'), kind: 'observance' },
    {
      month: 11,
      day: 31,
      name: t('Véspera de Ano Novo', "New Year's Eve"),
      kind: 'observance',
    },
  ];

  return includeObservances
    ? allEntries
    : allEntries.filter((entry) => entry.kind === 'public');
}

export function getHolidaysForYear(
  countryCode: string,
  year: number,
  includeObservances: boolean,
  language = 'en'
): Map<string, HolidayEntry[]> {
  const map = new Map<string, HolidayEntry[]>();
  if (!countryCode) return map;

  const insertEntry = (entry: HolidayEntry) => {
    const key = dayKey(entry.month, entry.day);
    const existing = map.get(key) || [];
    const alreadyExists = existing.some(
      (e) => e.name.toLowerCase() === entry.name.toLowerCase()
    );
    if (!alreadyExists) {
      existing.push(entry);
      existing.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'public' ? -1 : 1));
      map.set(key, existing);
    }
  };

  // Curated, complete European Portuguese dataset for Portugal (PT)
  if (countryCode.toUpperCase() === 'PT') {
    const ptEntries = getPortugalHolidays(year, includeObservances, language);
    for (const entry of ptEntries) {
      insertEntry(entry);
    }
    return map;
  }

  try {
    const langBase = language.split('-')[0].toLowerCase();
    const hd = new Holidays(countryCode, { languages: [langBase] });
    const list = hd.getHolidays(year) || [];

    for (const item of list) {
      const rawType = (item.type || 'public').toLowerCase();
      const isPublic = rawType === 'public' || rawType === 'bank';
      const kind: 'public' | 'observance' = isPublic ? 'public' : 'observance';

      if (!includeObservances && kind !== 'public') {
        continue;
      }

      // item.date is typically 'YYYY-MM-DD HH:mm:ss' in local country time
      const dateStr = String(item.date || '');
      const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (!match) continue;

      const parsedYear = Number(match[1]);
      const month = Number(match[2]) - 1;
      const day = Number(match[3]);

      if (parsedYear !== year || month < 0 || month > 11 || day < 1 || day > 31) {
        continue;
      }

      const cleanName = String(item.name || '').trim();
      if (!cleanName) continue;

      insertEntry({ month, day, name: cleanName, kind });
    }
  } catch (err) {
    console.warn('Failed to compute holidays for', countryCode, year, err);
  }

  return map;
}
