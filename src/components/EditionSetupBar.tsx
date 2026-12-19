import React, { useMemo, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowUpRight,
  Globe,
  Languages,
  Palette,
  RotateCcw,
  Ruler,
  Sparkles,
  Type,
} from 'lucide-react';
import type { CalendarSettings, CountryOption, PageColors, TextAlign } from '../types/calendar';
import {
  CALENDAR_LANGUAGES,
  getMonthNames,
  getWeekdayLabels,
} from '../utils/calendarMath';
import {
  DEFAULT_PAGE_COLORS,
  getExistingColors,
  PAGE_COLOR_FIELDS,
  PAGE_COLOR_PRESETS,
} from '../utils/pageColors';
import { clampMargin } from '../utils/storage';
import { FontSelect } from './FontSelect';
import { PageColorPicker } from './PageColorPicker';

interface EditionSetupBarProps {
  settings: CalendarSettings;
  countries: CountryOption[];
  publicHolidayCount: number;
  observanceCount: number;
  onUpdateSettings: (patch: Partial<CalendarSettings>) => void;
  onCountryChange: (countryCode: string) => void;
  onOpenColorsView?: () => void;
  onOpenFontsView?: () => void;
}

const MARGIN_PRESETS = [0, 8, 12, 18, 25];

export const EditionSetupBar: React.FC<EditionSetupBarProps> = ({
  settings,
  countries,
  publicHolidayCount,
  observanceCount,
  onUpdateSettings,
  onCountryChange,
  onOpenColorsView,
  onOpenFontsView,
}) => {
  const yearOptions = useMemo(() => {
    const base = new Date().getFullYear();
    const list: number[] = [];
    for (let y = base - 5; y <= base + 12; y++) {
      list.push(y);
    }
    if (!list.includes(settings.year)) {
      list.push(settings.year);
      list.sort((a, b) => a - b);
    }
    return list;
  }, [settings.year]);

  const sampleMonth = useMemo(
    () => getMonthNames(settings.language)[0] || 'January',
    [settings.language]
  );
  const sampleDays = useMemo(
    () => getWeekdayLabels(settings.weekStartsOn, settings.language).slice(0, 3).join(' · '),
    [settings.weekStartsOn, settings.language]
  );

  const [openColorKey, setOpenColorKey] = useState<keyof PageColors | null>(null);

  const existingColors = useMemo(
    () => getExistingColors(settings.colors),
    [settings.colors]
  );

  const handleColorChange = (key: keyof PageColors, value: string) => {
    onUpdateSettings({
      colors: {
        ...settings.colors,
        [key]: value.toUpperCase(),
      },
    });
  };

  const isPresetActive = (presetColors: PageColors) =>
    PAGE_COLOR_FIELDS.every(
      (f) => settings.colors[f.key].toLowerCase() === presetColors[f.key].toLowerCase()
    );

  return (
    <section className="atelier-card atelier-card-padded" aria-label="Calendar settings">
      <div className="setup-grid">
        <div className="field col-span-3">
          <label htmlFor="country-select" className="field-label type-label-md">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Globe size={13} />
              Country
            </span>
            <span className="type-mono-sm" style={{ color: 'var(--color-secondary)' }}>
              {publicHolidayCount} holidays
              {settings.includeObservances && observanceCount > 0
                ? ` · ${observanceCount}`
                : ''}
            </span>
          </label>
          <select
            id="country-select"
            className="select"
            value={settings.countryCode}
            onChange={(e) => onCountryChange(e.target.value)}
          >
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="field col-span-3">
          <label htmlFor="language-select" className="field-label type-label-md">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Languages size={13} />
              Language
            </span>
          </label>
          <select
            id="language-select"
            className="select"
            value={settings.language}
            onChange={(e) => onUpdateSettings({ language: e.target.value })}
          >
            {CALENDAR_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.label}
              </option>
            ))}
          </select>
        </div>

        <div className="field col-span-2">
          <label htmlFor="year-select" className="field-label type-label-md">
            Year
          </label>
          <select
            id="year-select"
            className="select type-mono-sm"
            value={settings.year}
            onChange={(e) => onUpdateSettings({ year: Number(e.target.value) })}
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <div className="field col-span-2">
          <span className="field-label type-label-md">Week starts on</span>
          <div className="segmented-control" role="group" aria-label="First day of week">
            <button
              type="button"
              className={`segmented-btn ${settings.weekStartsOn === 1 ? 'is-active' : ''}`}
              onClick={() => onUpdateSettings({ weekStartsOn: 1 })}
            >
              Mon
            </button>
            <button
              type="button"
              className={`segmented-btn ${settings.weekStartsOn === 0 ? 'is-active' : ''}`}
              onClick={() => onUpdateSettings({ weekStartsOn: 0 })}
            >
              Sun
            </button>
          </div>
        </div>

        <div className="field col-span-2">
          <label htmlFor="edition-title-input" className="field-label type-label-md">
            Title (optional)
          </label>
          <input
            id="edition-title-input"
            type="text"
            className="input"
            value={settings.editionTitle}
            maxLength={48}
            placeholder="Family Calendar"
            onChange={(e) => onUpdateSettings({ editionTitle: e.target.value })}
          />
        </div>
      </div>

      {/* Separate Photo & Days Margins + Toggles */}
      <div className="margins-panel">
        <div className="margins-grid">
          {/* Photo Margin */}
          <div className="margin-control-box">
            <div className="margin-control-top">
              <label
                htmlFor="photo-margin-slider"
                className="type-label-md"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <Ruler size={14} style={{ color: 'var(--color-primary)' }} />
                <span>Photo margin</span>
              </label>

              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <input
                  aria-label="Photo margin in millimeters"
                  type="number"
                  min={0}
                  max={30}
                  className="input type-mono-sm"
                  style={{ width: 62, height: 30, textAlign: 'center', padding: '0 6px' }}
                  value={settings.photoMarginMm}
                  onChange={(e) =>
                    onUpdateSettings({
                      photoMarginMm: clampMargin(Number(e.target.value)),
                    })
                  }
                />
                <span className="type-mono-sm" style={{ color: 'var(--color-on-surface-variant)' }}>
                  mm
                </span>
              </div>
            </div>

            <input
              id="photo-margin-slider"
              type="range"
              min={0}
              max={30}
              step={1}
              className="range-slider"
              value={settings.photoMarginMm}
              onChange={(e) =>
                onUpdateSettings({
                  photoMarginMm: clampMargin(Number(e.target.value)),
                })
              }
            />

            <div className="preset-group">
              {MARGIN_PRESETS.map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`preset-chip ${settings.photoMarginMm === value ? 'is-active' : ''}`}
                  onClick={() => onUpdateSettings({ photoMarginMm: value })}
                >
                  {value} mm
                </button>
              ))}
            </div>
          </div>

          {/* Days Area Margin */}
          <div className="margin-control-box">
            <div className="margin-control-top">
              <label
                htmlFor="calendar-margin-slider"
                className="type-label-md"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <Ruler size={14} style={{ color: 'var(--color-primary)' }} />
                <span>Days margin</span>
              </label>

              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <input
                  aria-label="Days area margin in millimeters"
                  type="number"
                  min={0}
                  max={30}
                  className="input type-mono-sm"
                  style={{ width: 62, height: 30, textAlign: 'center', padding: '0 6px' }}
                  value={settings.calendarMarginMm}
                  onChange={(e) =>
                    onUpdateSettings({
                      calendarMarginMm: clampMargin(Number(e.target.value)),
                    })
                  }
                />
                <span className="type-mono-sm" style={{ color: 'var(--color-on-surface-variant)' }}>
                  mm
                </span>
              </div>
            </div>

            <input
              id="calendar-margin-slider"
              type="range"
              min={0}
              max={30}
              step={1}
              className="range-slider"
              value={settings.calendarMarginMm}
              onChange={(e) =>
                onUpdateSettings({
                  calendarMarginMm: clampMargin(Number(e.target.value)),
                })
              }
            />

            <div className="preset-group">
              {MARGIN_PRESETS.map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`preset-chip ${settings.calendarMarginMm === value ? 'is-active' : ''}`}
                  onClick={() => onUpdateSettings({ calendarMarginMm: value })}
                >
                  {value} mm
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="toggles-bar">
          <label
            className="toggle-row"
            style={{ gap: 8 }}
            title="Show or hide the month name above the calendar grid"
          >
            <span
              className="type-label-md"
              style={{ color: 'var(--color-on-surface-variant)' }}
            >
              Show month name
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.showMonthName}
              className={`toggle-switch ${settings.showMonthName ? 'is-on' : ''}`}
              onClick={() =>
                onUpdateSettings({ showMonthName: !settings.showMonthName })
              }
            />
          </label>

          <label
            className="toggle-row"
            style={{ gap: 8 }}
            title="Show or hide the calendar name at the bottom of each page"
          >
            <span
              className="type-label-md"
              style={{ color: 'var(--color-on-surface-variant)' }}
            >
              Show calendar name
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.showCalendarName}
              className={`toggle-switch ${settings.showCalendarName ? 'is-on' : ''}`}
              onClick={() =>
                onUpdateSettings({ showCalendarName: !settings.showCalendarName })
              }
            />
          </label>

          <label
            className="toggle-row"
            style={{ gap: 8 }}
            title="Show or hide the page number at the bottom of each page"
          >
            <span
              className="type-label-md"
              style={{ color: 'var(--color-on-surface-variant)' }}
            >
              Show page number
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.showPageNumber}
              className={`toggle-switch ${settings.showPageNumber ? 'is-on' : ''}`}
              onClick={() =>
                onUpdateSettings({ showPageNumber: !settings.showPageNumber })
              }
            />
          </label>

          <label
            className="toggle-row"
            style={{ gap: 8 }}
            title="Show or hide grid lines around empty cells before the 1st and after the last day of the month"
          >
            <span
              className="type-label-md"
              style={{ color: 'var(--color-on-surface-variant)' }}
            >
              Empty cell lines
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.showEmptyCellLines}
              className={`toggle-switch ${settings.showEmptyCellLines ? 'is-on' : ''}`}
              onClick={() =>
                onUpdateSettings({ showEmptyCellLines: !settings.showEmptyCellLines })
              }
            />
          </label>

          <label
            className="toggle-row"
            style={{ gap: 8 }}
            title="Show national observances and important dates alongside public holidays"
          >
            <span
              className="type-label-md"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                color: 'var(--color-on-surface-variant)',
              }}
            >
              <Sparkles size={13} />
              Important dates
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.includeObservances}
              className={`toggle-switch ${settings.includeObservances ? 'is-on' : ''}`}
              onClick={() =>
                onUpdateSettings({ includeObservances: !settings.includeObservances })
              }
            />
          </label>
        </div>
      </div>

      {/* Google Fonts Selectors */}
      <div className="fonts-strip">
        <div className="colors-strip-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div className="fonts-strip-header type-label-md">
              <Type size={14} style={{ color: 'var(--color-primary)' }} />
              <span>Fonts (Google Fonts)</span>
            </div>
            {onOpenFontsView && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: '3px 8px', fontSize: 12, color: 'var(--color-primary)' }}
                onClick={onOpenFontsView}
                title="Open focused Fonts view with live preview"
              >
                <span>Edit with preview</span>
                <ArrowUpRight size={13} />
              </button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="type-label-md" style={{ color: 'var(--color-on-surface-variant)' }}>
              Weekday alignment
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
                  style={{ padding: '4px 9px' }}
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

        <div className="fonts-grid">
          <FontSelect
            id="month-font-select"
            label="Month name"
            value={settings.monthFont}
            sampleText={sampleMonth}
            disabled={!settings.showMonthName}
            onChange={(monthFont) => onUpdateSettings({ monthFont })}
          />
          <FontSelect
            id="days-font-select"
            label="Days of week"
            value={settings.daysFont}
            sampleText={sampleDays}
            onChange={(daysFont) => onUpdateSettings({ daysFont })}
          />
          <FontSelect
            id="numbers-font-select"
            label="Day numbers"
            value={settings.numbersFont}
            sampleText="1 2 15 31"
            onChange={(numbersFont) => onUpdateSettings({ numbersFont })}
          />
        </div>
      </div>

      {/* Page Colors */}
      <div className="colors-strip">
        <div className="colors-strip-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div className="fonts-strip-header type-label-md">
              <Palette size={14} style={{ color: 'var(--color-primary)' }} />
              <span>Page colors</span>
            </div>
            {onOpenColorsView && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: '3px 8px', fontSize: 12, color: 'var(--color-primary)' }}
                onClick={onOpenColorsView}
                title="Open focused Colors view with live preview"
              >
                <span>Edit with preview</span>
                <ArrowUpRight size={13} />
              </button>
            )}
          </div>

          <div className="preset-group">
            {PAGE_COLOR_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`preset-chip ${isPresetActive(preset.colors) ? 'is-active' : ''}`}
                onClick={() => onUpdateSettings({ colors: { ...preset.colors } })}
              >
                <span
                  className="preset-dots"
                  aria-hidden="true"
                >
                  <span style={{ backgroundColor: preset.colors.pageBackground }} />
                  <span style={{ backgroundColor: preset.colors.monthHeaderColor }} />
                  <span style={{ backgroundColor: preset.colors.holidayColor }} />
                </span>
                <span>{preset.name}</span>
              </button>
            ))}

            {!isPresetActive(DEFAULT_PAGE_COLORS) && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: '4px 8px', fontSize: 12 }}
                onClick={() => onUpdateSettings({ colors: { ...DEFAULT_PAGE_COLORS } })}
                title="Reset page colors to default"
              >
                <RotateCcw size={12} />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        <div className="colors-grid">
          {PAGE_COLOR_FIELDS.map((field) => {
            const val = settings.colors[field.key];
            return (
              <PageColorPicker
                key={field.key}
                label={field.label}
                value={val}
                existingColors={existingColors}
                isOpen={openColorKey === field.key}
                onToggle={() =>
                  setOpenColorKey((prev) => (prev === field.key ? null : field.key))
                }
                onClose={() =>
                  setOpenColorKey((prev) => (prev === field.key ? null : prev))
                }
                onChange={(hex) => handleColorChange(field.key, hex)}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
};
