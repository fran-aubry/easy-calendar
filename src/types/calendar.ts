export type ImageFit = 'cover' | 'contain';
export type FocalPoint = 'top' | 'center' | 'bottom';
export type TextAlign = 'left' | 'center' | 'right';
export type PersonalDateAccent = 'pine' | 'terracotta' | 'burgundy';
export type StudioView = 'grid' | 'preview' | 'colors' | 'fonts' | 'dates';

export type PersonalDateIcon =
  | 'cake'
  | 'flowers'
  | 'gift'
  | 'champagne'
  | 'heart'
  | 'rings'
  | 'baby'
  | 'paw'
  | 'airplane'
  | 'sun'
  | 'mountain'
  | 'home'
  | 'teacup'
  | 'music'
  | 'graduation'
  | 'star';

export interface PageColors {
  pageBackground: string;
  monthHeaderColor: string;
  weekdayColor: string;
  weekendColor: string;
  dayNumberColor: string;
  gridLineColor: string;
  weekendCellBg: string;
  emptyCellBg: string;
  holidayColor: string;
  holidayCellBg: string;
  observanceColor: string;
}

export interface MonthSlot {
  monthIndex: number; // 0 = Jan, 11 = Dec
  imageDataUrl: string | null; // Legacy inline data URL or generated sample plate
  imageUrl?: string | null; // Firebase Cloud Storage download URL (full original quality)
  storagePath?: string | null; // Firebase Cloud Storage object path
  fileName?: string;
  fit: ImageFit;
  focalPoint: FocalPoint;
  caption: string;
}

export function getMonthImageSrc(
  slot: Pick<MonthSlot, 'imageUrl' | 'imageDataUrl'>
): string | null {
  return slot.imageUrl || slot.imageDataUrl || null;
}

export interface PersonalDate {
  id: string;
  month: number; // 0..11
  day: number; // 1..31
  title: string;
  accent: PersonalDateAccent;
  icon?: PersonalDateIcon | null;
}

export interface CalendarSettings {
  year: number;
  countryCode: string;
  language: string;
  includeObservances: boolean;
  weekStartsOn: 0 | 1; // 0 = Sunday, 1 = Monday
  photoMarginMm: number; // 0..30 mm
  calendarMarginMm: number; // 0..30 mm
  showMarginGuides: boolean;
  showMonthName: boolean;
  showCalendarName: boolean;
  showPageNumber: boolean;
  showEmptyCellLines: boolean;
  monthFont: string;
  daysFont: string;
  numbersFont: string;
  weekdayAlign: TextAlign;
  colors: PageColors;
  editionTitle: string;
  theme: 'light' | 'dark';
}

export interface CalendarState {
  settings: CalendarSettings;
  months: MonthSlot[];
  personalDates: PersonalDate[];
}

export interface HolidayEntry {
  month: number; // 0..11
  day: number; // 1..31
  name: string;
  kind: 'public' | 'observance';
}

export interface CountryOption {
  code: string;
  name: string;
}
