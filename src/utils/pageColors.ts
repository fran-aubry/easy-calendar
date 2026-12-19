import type { PageColors } from '../types/calendar';

export const DEFAULT_PAGE_COLORS: PageColors = {
  pageBackground: '#FFFFFF',
  monthHeaderColor: '#04442C',
  weekdayColor: '#404943',
  weekendColor: '#994626',
  dayNumberColor: '#191C1A',
  gridLineColor: '#C0C9C1',
  weekendCellBg: '#F4F6F2',
  emptyCellBg: '#F8FAF6',
  holidayColor: '#994626',
  holidayCellBg: '#FDF4F0',
  observanceColor: '#04442C',
};

export interface PageColorPreset {
  id: string;
  name: string;
  colors: PageColors;
}

export const PAGE_COLOR_PRESETS: PageColorPreset[] = [
  {
    id: 'default',
    name: 'Classic',
    colors: DEFAULT_PAGE_COLORS,
  },
  {
    id: 'cream',
    name: 'Warm Cream',
    colors: {
      pageBackground: '#FAF6F0',
      monthHeaderColor: '#3B2B22',
      weekdayColor: '#6B584B',
      weekendColor: '#A94D2B',
      dayNumberColor: '#2A201A',
      gridLineColor: '#D7C9BA',
      weekendCellBg: '#F2EAE0',
      emptyCellBg: '#F5EFE7',
      holidayColor: '#A94D2B',
      holidayCellBg: '#F7E7DF',
      observanceColor: '#3D5A45',
    },
  },
  {
    id: 'minimal',
    name: 'Minimal Mono',
    colors: {
      pageBackground: '#FFFFFF',
      monthHeaderColor: '#18181B',
      weekdayColor: '#52525B',
      weekendColor: '#18181B',
      dayNumberColor: '#18181B',
      gridLineColor: '#D4D4D8',
      weekendCellBg: '#F4F4F5',
      emptyCellBg: '#FAFAFA',
      holidayColor: '#B91C1C',
      holidayCellBg: '#FEF2F2',
      observanceColor: '#3F3F46',
    },
  },
  {
    id: 'coastal',
    name: 'Coastal Navy',
    colors: {
      pageBackground: '#FFFFFF',
      monthHeaderColor: '#1B3A5C',
      weekdayColor: '#4A5D73',
      weekendColor: '#C0563B',
      dayNumberColor: '#162436',
      gridLineColor: '#CBD5E1',
      weekendCellBg: '#F1F5F9',
      emptyCellBg: '#F8FAFC',
      holidayColor: '#C0563B',
      holidayCellBg: '#FDF2EE',
      observanceColor: '#1B3A5C',
    },
  },
  {
    id: 'dark',
    name: 'Charcoal Dark',
    colors: {
      pageBackground: '#171A18',
      monthHeaderColor: '#99D3B2',
      weekdayColor: '#A7B0AA',
      weekendColor: '#FFB59B',
      dayNumberColor: '#EFF1ED',
      gridLineColor: '#363C38',
      weekendCellBg: '#1F2421',
      emptyCellBg: '#131614',
      holidayColor: '#FFB59B',
      holidayCellBg: '#2C211D',
      observanceColor: '#99D3B2',
    },
  },
];

export const PAGE_COLOR_FIELDS: Array<{
  key: keyof PageColors;
  label: string;
}> = [
  { key: 'pageBackground', label: 'Page background' },
  { key: 'monthHeaderColor', label: 'Month name & line' },
  { key: 'dayNumberColor', label: 'Day numbers' },
  { key: 'weekdayColor', label: 'Weekday labels' },
  { key: 'weekendColor', label: 'Weekend accent' },
  { key: 'gridLineColor', label: 'Grid lines' },
  { key: 'weekendCellBg', label: 'Weekend cells' },
  { key: 'emptyCellBg', label: 'Empty cells' },
  { key: 'holidayColor', label: 'Holidays text' },
  { key: 'holidayCellBg', label: 'Holiday cells' },
  { key: 'observanceColor', label: 'Important dates' },
];

export function isValidHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
}

export function normalizeHexColor(
  raw: string,
  allowShorthand = true
): string | null {
  const trimmed = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) {
    return `#${trimmed.toUpperCase()}`;
  }
  if (allowShorthand && /^[0-9a-fA-F]{3}$/.test(trimmed)) {
    const expanded = trimmed
      .split('')
      .map((ch) => ch + ch)
      .join('');
    return `#${expanded.toUpperCase()}`;
  }
  return null;
}

export function isLightHexColor(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 165;
}

export interface ExistingColorEntry {
  hex: string;
  labels: string[];
}

export function getExistingColors(colors: PageColors): ExistingColorEntry[] {
  const byHex = new Map<string, ExistingColorEntry>();
  for (const field of PAGE_COLOR_FIELDS) {
    const normalized = normalizeHexColor(colors[field.key], false);
    if (!normalized) continue;
    const existing = byHex.get(normalized);
    if (existing) {
      existing.labels.push(field.label);
    } else {
      byHex.set(normalized, { hex: normalized, labels: [field.label] });
    }
  }
  return Array.from(byHex.values());
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) {
    return `rgba(0, 0, 0, ${alpha})`;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function sanitizePageColors(raw?: Partial<PageColors>): PageColors {
  const result: PageColors = { ...DEFAULT_PAGE_COLORS };
  if (!raw) return result;
  for (const field of PAGE_COLOR_FIELDS) {
    const candidate = raw[field.key];
    if (isValidHexColor(candidate)) {
      result[field.key] = candidate;
    }
  }
  return result;
}
