import React, { useEffect, useMemo, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Check,
  ChevronLeft,
  ChevronRight,
  CopyCheck,
  RotateCcw,
  Ruler,
  Search,
  Type,
  X,
} from 'lucide-react';
import {
  getMonthImageSrc,
  type CalendarSettings,
  type HolidayEntry,
  type MonthSlot,
  type PersonalDate,
  type TextAlign,
} from '../types/calendar';
import {
  getMonthNames,
  getMonthShortNames,
  getWeekdayLabels,
} from '../utils/calendarMath';
import {
  DEFAULT_FONTS,
  ensureGoogleFontLoaded,
  FONT_CATEGORIES,
  FONT_PAIRING_PRESETS,
  getFontCssStack,
  GOOGLE_FONT_OPTIONS,
  type FontPairingPreset,
  type GoogleFontOption,
} from '../utils/googleFonts';
import { A4SpreadSheet } from './A4SpreadSheet';

interface FontsWorkbenchProps {
  months: MonthSlot[];
  selectedMonth: number;
  settings: CalendarSettings;
  holidaysMap: Map<string, HolidayEntry[]>;
  personalDatesMap: Map<string, PersonalDate[]>;
  onSelectMonth: (monthIndex: number) => void;
  onUpdateSettings: (patch: Partial<CalendarSettings>) => void;
}

type FontSlotKey = 'monthFont' | 'daysFont' | 'numbersFont';
type CategoryFilter = 'All' | GoogleFontOption['category'];

const CATEGORY_FILTERS: CategoryFilter[] = ['All', ...FONT_CATEGORIES];

export const FontsWorkbench: React.FC<FontsWorkbenchProps> = ({
  months,
  selectedMonth,
  settings,
  holidaysMap,
  personalDatesMap,
  onSelectMonth,
  onUpdateSettings,
}) => {
  const [activeSlot, setActiveSlot] = useState<FontSlotKey>('monthFont');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const slot = months[selectedMonth];
  const monthNames = getMonthNames(settings.language);
  const monthShortNames = getMonthShortNames(settings.language);

  const sampleMonth = monthNames[selectedMonth] || 'January';
  const sampleDays = useMemo(
    () =>
      getWeekdayLabels(settings.weekStartsOn, settings.language)
        .slice(0, 3)
        .join(' · '),
    [settings.weekStartsOn, settings.language]
  );

  const fontSlots: Array<{
    key: FontSlotKey;
    label: string;
    value: string;
    sample: string;
    hidden?: boolean;
  }> = [
    {
      key: 'monthFont',
      label: 'Month name',
      value: settings.monthFont,
      sample: sampleMonth,
      hidden: !settings.showMonthName,
    },
    {
      key: 'daysFont',
      label: 'Days of week',
      value: settings.daysFont,
      sample: sampleDays,
    },
    {
      key: 'numbersFont',
      label: 'Day numbers',
      value: settings.numbersFont,
      sample: '1 2 15 31',
    },
  ];

  const currentSlotMeta = fontSlots.find((s) => s.key === activeSlot) ?? fontSlots[0];
  const currentFontValue = settings[activeSlot];

  const filteredFonts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return GOOGLE_FONT_OPTIONS.filter((opt) => {
      const matchesCat = categoryFilter === 'All' || opt.category === categoryFilter;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        opt.family.toLowerCase().includes(q) ||
        opt.category.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, searchQuery]);

  // Preload visible gallery fonts and preset heading fonts for true visual previews
  useEffect(() => {
    for (const preset of FONT_PAIRING_PRESETS) {
      void ensureGoogleFontLoaded(preset.monthFont);
    }
  }, []);

  useEffect(() => {
    for (const opt of filteredFonts) {
      void ensureGoogleFontLoaded(opt.family);
    }
  }, [filteredFonts]);

  const isDefaultFonts =
    settings.monthFont.toLowerCase() === DEFAULT_FONTS.monthFont.toLowerCase() &&
    settings.daysFont.toLowerCase() === DEFAULT_FONTS.daysFont.toLowerCase() &&
    settings.numbersFont.toLowerCase() === DEFAULT_FONTS.numbersFont.toLowerCase();

  const isPresetActive = (preset: FontPairingPreset) =>
    settings.monthFont.toLowerCase() === preset.monthFont.toLowerCase() &&
    settings.daysFont.toLowerCase() === preset.daysFont.toLowerCase() &&
    settings.numbersFont.toLowerCase() === preset.numbersFont.toLowerCase();

  const trimmedQuery = searchQuery.trim();
  const hasExactCuratedMatch = GOOGLE_FONT_OPTIONS.some(
    (opt) => opt.family.toLowerCase() === trimmedQuery.toLowerCase()
  );

  const applyFontToActiveSlot = (family: string) => {
    const cleaned = family.trim();
    if (!cleaned) return;
    void ensureGoogleFontLoaded(cleaned);
    onUpdateSettings({ [activeSlot]: cleaned });
  };

  const applyFontToAllSlots = (family: string) => {
    const cleaned = family.trim();
    if (!cleaned) return;
    void ensureGoogleFontLoaded(cleaned);
    onUpdateSettings({
      monthFont: cleaned,
      daysFont: cleaned,
      numbersFont: cleaned,
    });
  };

  const allSlotsMatchCurrent =
    settings.monthFont.toLowerCase() === currentFontValue.toLowerCase() &&
    settings.daysFont.toLowerCase() === currentFontValue.toLowerCase() &&
    settings.numbersFont.toLowerCase() === currentFontValue.toLowerCase();

  return (
    <section aria-label="Calendar font studio">
      <div className="colors-workbench-layout">
        {/* Left: Sticky Live A4 Preview */}
        <div className="colors-preview-column">
          <div className="spread-stage colors-preview-stage">
            <div className="spread-stage-toolbar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-outline btn-icon-sm"
                  onClick={() => onSelectMonth((selectedMonth + 11) % 12)}
                  aria-label="Previous month"
                  title="Previous month"
                >
                  <ChevronLeft size={16} />
                </button>
                <span className="type-headline-md" style={{ minWidth: 144, textAlign: 'center' }}>
                  {monthNames[selectedMonth]} {settings.year}
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-icon-sm"
                  onClick={() => onSelectMonth((selectedMonth + 1) % 12)}
                  aria-label="Next month"
                  title="Next month"
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              <label
                className="toggle-row"
                style={{ gap: 6 }}
                title="Toggle margin guides"
              >
                <span
                  className="type-label-md"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    color: 'var(--color-on-surface-variant)',
                  }}
                >
                  <Ruler size={13} />
                  Margin guides
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.showMarginGuides}
                  className={`toggle-switch ${settings.showMarginGuides ? 'is-on' : ''}`}
                  onClick={() =>
                    onUpdateSettings({ showMarginGuides: !settings.showMarginGuides })
                  }
                />
              </label>
            </div>

            <div className="month-nav-pills" role="tablist" aria-label="Select month">
              {monthShortNames.map((short, idx) => (
                <button
                  key={`${idx}-${short}`}
                  type="button"
                  role="tab"
                  aria-selected={selectedMonth === idx}
                  className={`month-pill ${selectedMonth === idx ? 'is-active' : ''}`}
                  onClick={() => onSelectMonth(idx)}
                >
                  {getMonthImageSrc(months[idx]) && <span className="month-pill-indicator" />}
                  <span>{short}</span>
                </button>
              ))}
            </div>

            <A4SpreadSheet
              monthSlot={slot}
              settings={settings}
              holidaysMap={holidaysMap}
              personalDatesMap={personalDatesMap}
            />
          </div>
        </div>

        {/* Right: Focused Font Studio Controls */}
        <aside className="atelier-card atelier-card-padded colors-studio-panel">
          <div className="colors-studio-header">
            <div>
              <h2
                className="type-headline-md"
                style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}
              >
                <Type size={19} style={{ color: 'var(--color-primary)' }} />
                <span>Page Fonts</span>
              </h2>
              <p
                className="type-body-md"
                style={{ margin: '4px 0 0', color: 'var(--color-on-surface-variant)' }}
              >
                Pick a curated pairing or preview Google Fonts live for each part of the calendar.
              </p>
            </div>

            {!isDefaultFonts && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => onUpdateSettings({ ...DEFAULT_FONTS })}
                title="Reset fonts to default"
              >
                <RotateCcw size={13} />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Font Pairing Presets */}
          <div className="colors-studio-section">
            <div className="colors-studio-section-title">Pairings</div>
            <div className="preset-group">
              {FONT_PAIRING_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`preset-chip ${isPresetActive(preset) ? 'is-active' : ''}`}
                  onClick={() => {
                    void ensureGoogleFontLoaded(preset.monthFont);
                    void ensureGoogleFontLoaded(preset.daysFont);
                    void ensureGoogleFontLoaded(preset.numbersFont);
                    onUpdateSettings({
                      monthFont: preset.monthFont,
                      daysFont: preset.daysFont,
                      numbersFont: preset.numbersFont,
                    });
                  }}
                >
                  <span style={{ fontFamily: getFontCssStack(preset.monthFont) }}>
                    {preset.name}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Active Font Role Selector */}
          <div className="colors-studio-section">
            <div className="fonts-slot-header">
              <div className="colors-studio-section-title">Editing</div>
              {!allSlotsMatchCurrent && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ padding: '2px 7px', fontSize: 12, color: 'var(--color-primary)' }}
                  onClick={() => applyFontToAllSlots(currentFontValue)}
                  title={`Use ${currentFontValue} for Month name, Days of week, and Day numbers`}
                >
                  <CopyCheck size={13} />
                  <span>Use {currentFontValue} for all</span>
                </button>
              )}
            </div>

            <div className="fonts-slot-grid" role="tablist" aria-label="Font target">
              {fontSlots.map((item) => {
                const isSelected = activeSlot === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={`font-slot-card ${isSelected ? 'is-active' : ''} ${
                      item.hidden ? 'is-muted' : ''
                    }`}
                    onClick={() => setActiveSlot(item.key)}
                  >
                    <div className="font-slot-card-top">
                      <span className="font-slot-label">{item.label}</span>
                      {item.hidden && <span className="font-slot-hidden-tag">Hidden</span>}
                    </div>
                    <div
                      className="font-slot-sample"
                      style={{ fontFamily: getFontCssStack(item.value) }}
                    >
                      {item.sample}
                    </div>
                    <div className="font-slot-family">{item.value}</div>
                  </button>
                );
              })}
            </div>

            {activeSlot === 'monthFont' && !settings.showMonthName && (
              <div className="fonts-hidden-notice">
                <span className="type-label-md">
                  Month name is currently hidden on pages.
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ padding: '3px 9px', fontSize: 12 }}
                  onClick={() => onUpdateSettings({ showMonthName: true })}
                >
                  Show month name
                </button>
              </div>
            )}

            <div className="fonts-align-row">
              <span className="type-label-md" style={{ color: 'var(--color-on-surface-variant)' }}>
                Days of week alignment
              </span>
              <div
                className="segmented-control cols-3"
                role="group"
                aria-label="Days of week text alignment"
              >
                {(
                  [
                    { value: 'left', label: 'Left', Icon: AlignLeft },
                    { value: 'center', label: 'Center', Icon: AlignCenter },
                    { value: 'right', label: 'Right', Icon: AlignRight },
                  ] as Array<{ value: TextAlign; label: string; Icon: typeof AlignLeft }>
                ).map(({ value, label, Icon }) => (
                  <button
                    key={value}
                    type="button"
                    className={`segmented-btn ${settings.weekdayAlign === value ? 'is-active' : ''}`}
                    style={{ padding: '5px 10px' }}
                    aria-pressed={settings.weekdayAlign === value}
                    title={`Align days of week ${label.toLowerCase()}`}
                    onClick={() => onUpdateSettings({ weekdayAlign: value })}
                  >
                    <Icon size={13} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Visual Font Gallery */}
          <div className="colors-studio-section">
            <div className="fonts-slot-header">
              <div className="colors-studio-section-title">
                Choose font for {currentSlotMeta.label}
              </div>
              <span className="type-mono-sm" style={{ color: 'var(--color-on-surface-variant)' }}>
                {filteredFonts.length} fonts
              </span>
            </div>

            <div className="fonts-filter-bar">
              <div className="preset-group">
                {CATEGORY_FILTERS.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`preset-chip ${categoryFilter === cat ? 'is-active' : ''}`}
                    onClick={() => setCategoryFilter(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="fonts-search-row">
                <div className="fonts-search-wrap">
                  <Search size={14} className="fonts-search-icon" aria-hidden="true" />
                  <input
                    type="text"
                    className="input fonts-search-input"
                    placeholder="Search or enter any Google Font (e.g. Syne)…"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && trimmedQuery) {
                        e.preventDefault();
                        applyFontToActiveSlot(trimmedQuery);
                      }
                    }}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="fonts-search-clear"
                      aria-label="Clear font search"
                      onClick={() => setSearchQuery('')}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                {trimmedQuery && !hasExactCuratedMatch && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ height: 36 }}
                    onClick={() => applyFontToActiveSlot(trimmedQuery)}
                  >
                    Apply &ldquo;{trimmedQuery}&rdquo;
                  </button>
                )}
              </div>
            </div>

            {filteredFonts.length === 0 ? (
              <div className="fonts-empty-state">
                <p className="type-body-md" style={{ margin: 0 }}>
                  No curated fonts match &ldquo;{trimmedQuery}&rdquo;.
                </p>
                {trimmedQuery && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => applyFontToActiveSlot(trimmedQuery)}
                  >
                    Load &ldquo;{trimmedQuery}&rdquo; from Google Fonts
                  </button>
                )}
              </div>
            ) : (
              <div
                className="fonts-gallery-grid"
                role="listbox"
                aria-label={`Fonts for ${currentSlotMeta.label}`}
              >
                {filteredFonts.map((opt) => {
                  const isActive =
                    currentFontValue.trim().toLowerCase() === opt.family.toLowerCase();
                  return (
                    <button
                      key={opt.family}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      className={`font-gallery-card ${isActive ? 'is-active' : ''}`}
                      onClick={() => applyFontToActiveSlot(opt.family)}
                    >
                      <div className="font-gallery-card-top">
                        <span className="font-gallery-name">{opt.family}</span>
                        {isActive ? (
                          <span className="font-gallery-check" aria-hidden="true">
                            <Check size={12} strokeWidth={2.8} />
                          </span>
                        ) : (
                          <span className="font-gallery-cat">{opt.category}</span>
                        )}
                      </div>
                      <div
                        className="font-gallery-specimen"
                        style={{ fontFamily: getFontCssStack(opt.family) }}
                      >
                        {currentSlotMeta.sample}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
};
