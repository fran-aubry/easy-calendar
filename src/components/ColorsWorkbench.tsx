import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Palette,
  RotateCcw,
  Ruler,
} from 'lucide-react';
import {
  getMonthImageSrc,
  type CalendarSettings,
  type HolidayEntry,
  type MonthSlot,
  type PageColors,
  type PersonalDate,
} from '../types/calendar';
import { getMonthNames, getMonthShortNames } from '../utils/calendarMath';
import {
  DEFAULT_PAGE_COLORS,
  getExistingColors,
  PAGE_COLOR_FIELDS,
  PAGE_COLOR_PRESETS,
} from '../utils/pageColors';
import { A4SpreadSheet } from './A4SpreadSheet';
import { PageColorPicker } from './PageColorPicker';

interface ColorsWorkbenchProps {
  months: MonthSlot[];
  selectedMonth: number;
  settings: CalendarSettings;
  holidaysMap: Map<string, HolidayEntry[]>;
  personalDatesMap: Map<string, PersonalDate[]>;
  onSelectMonth: (monthIndex: number) => void;
  onUpdateSettings: (patch: Partial<CalendarSettings>) => void;
}

const COLOR_GROUPS: Array<{
  title: string;
  keys: Array<keyof PageColors>;
}> = [
  {
    title: 'Page & Typography',
    keys: ['pageBackground', 'monthHeaderColor', 'dayNumberColor', 'weekdayColor'],
  },
  {
    title: 'Grid & Weekends',
    keys: ['gridLineColor', 'weekendColor', 'weekendCellBg', 'emptyCellBg'],
  },
  {
    title: 'Holidays & Dates',
    keys: ['holidayColor', 'holidayCellBg', 'observanceColor'],
  },
];

const FIELD_LABEL_BY_KEY = new Map<keyof PageColors, string>(
  PAGE_COLOR_FIELDS.map((f) => [f.key, f.label])
);

export const ColorsWorkbench: React.FC<ColorsWorkbenchProps> = ({
  months,
  selectedMonth,
  settings,
  holidaysMap,
  personalDatesMap,
  onSelectMonth,
  onUpdateSettings,
}) => {
  const [openColorKey, setOpenColorKey] = useState<keyof PageColors | null>(null);

  const slot = months[selectedMonth];
  const monthNames = getMonthNames(settings.language);
  const monthShortNames = getMonthShortNames(settings.language);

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
    <section aria-label="Calendar color studio">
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

        {/* Right: Focused Color Controls */}
        <aside className="atelier-card atelier-card-padded colors-studio-panel">
          <div className="colors-studio-header">
            <div>
              <h2
                className="type-headline-md"
                style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}
              >
                <Palette size={19} style={{ color: 'var(--color-primary)' }} />
                <span>Page Colors</span>
              </h2>
              <p
                className="type-body-md"
                style={{ margin: '4px 0 0', color: 'var(--color-on-surface-variant)' }}
              >
                Pick a preset or click any swatch to enter hex, open the color wheel, or reuse an existing color.
              </p>
            </div>

            {!isPresetActive(DEFAULT_PAGE_COLORS) && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => onUpdateSettings({ colors: { ...DEFAULT_PAGE_COLORS } })}
                title="Reset page colors to default"
              >
                <RotateCcw size={13} />
                <span>Reset</span>
              </button>
            )}
          </div>

          <div className="colors-studio-section">
            <div className="colors-studio-section-title">Presets</div>
            <div className="preset-group">
              {PAGE_COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`preset-chip ${isPresetActive(preset.colors) ? 'is-active' : ''}`}
                  onClick={() => onUpdateSettings({ colors: { ...preset.colors } })}
                >
                  <span className="preset-dots" aria-hidden="true">
                    <span style={{ backgroundColor: preset.colors.pageBackground }} />
                    <span style={{ backgroundColor: preset.colors.monthHeaderColor }} />
                    <span style={{ backgroundColor: preset.colors.holidayColor }} />
                  </span>
                  <span>{preset.name}</span>
                </button>
              ))}
            </div>
          </div>

          {COLOR_GROUPS.map((group) => (
            <div key={group.title} className="colors-studio-section">
              <div className="colors-studio-section-title">{group.title}</div>
              <div className="colors-studio-grid">
                {group.keys.map((key) => {
                  const label = FIELD_LABEL_BY_KEY.get(key) ?? key;
                  const val = settings.colors[key];
                  return (
                    <PageColorPicker
                      key={key}
                      label={label}
                      value={val}
                      existingColors={existingColors}
                      isOpen={openColorKey === key}
                      onToggle={() =>
                        setOpenColorKey((prev) => (prev === key ? null : key))
                      }
                      onClose={() =>
                        setOpenColorKey((prev) => (prev === key ? null : prev))
                      }
                      onChange={(hex) => handleColorChange(key, hex)}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </aside>
      </div>
    </section>
  );
};
