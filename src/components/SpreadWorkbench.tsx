import React, { useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Frame,
  ImagePlus,
  Loader2,
  Ruler,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  getMonthImageSrc,
  type CalendarSettings,
  type FocalPoint,
  type HolidayEntry,
  type ImageFit,
  type MonthSlot,
  type PersonalDate,
} from '../types/calendar';
import { getMonthNames, getMonthShortNames } from '../utils/calendarMath';
import { getCountryName } from '../utils/holidays';
import { A4SpreadSheet } from './A4SpreadSheet';
import { PersonalDatesPanel } from './PersonalDatesPanel';

interface SpreadWorkbenchProps {
  months: MonthSlot[];
  selectedMonth: number;
  settings: CalendarSettings;
  holidaysMap: Map<string, HolidayEntry[]>;
  holidaysByMonth: Map<number, HolidayEntry[]>;
  personalDates: PersonalDate[];
  personalDatesMap: Map<string, PersonalDate[]>;
  onSelectMonth: (monthIndex: number) => void;
  onUpdateMonth: (monthIndex: number, patch: Partial<MonthSlot>) => void;
  onUploadSingle: (monthIndex: number, file: File) => void;
  onRemoveImage: (monthIndex: number) => void;
  onUpdateSettings: (patch: Partial<CalendarSettings>) => void;
  onAddPersonalDate: (date: Omit<PersonalDate, 'id'>) => void;
  onUpdatePersonalDate: (id: string, patch: Partial<Omit<PersonalDate, 'id'>>) => void;
  onRemovePersonalDate: (id: string) => void;
  onExportSingleMonth: (monthIndex: number) => void;
  isExporting: boolean;
  uploadingProgress?: number;
}

export const SpreadWorkbench: React.FC<SpreadWorkbenchProps> = ({
  months,
  selectedMonth,
  settings,
  holidaysMap,
  holidaysByMonth,
  personalDates,
  personalDatesMap,
  onSelectMonth,
  onUpdateMonth,
  onUploadSingle,
  onRemoveImage,
  onUpdateSettings,
  onAddPersonalDate,
  onUpdatePersonalDate,
  onRemovePersonalDate,
  onExportSingleMonth,
  isExporting,
  uploadingProgress,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [prefillDate, setPrefillDate] = useState<{ month: number; day: number } | null>(
    null
  );

  const slot = months[selectedMonth];
  const monthHolidays = holidaysByMonth.get(selectedMonth) || [];
  const countryName = getCountryName(settings.countryCode);
  const monthNames = getMonthNames(settings.language);
  const monthShortNames = getMonthShortNames(settings.language);

  const handleDayClick = (month: number, day: number) => {
    setPrefillDate({ month, day });
    const input = document.getElementById('pd-title');
    if (input) {
      input.focus();
    }
  };

  return (
    <section aria-label="Calendar page preview">
      <div className="workbench-layout">
        {/* Left: Interactive Page Preview */}
        <div className="spread-stage">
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
              <span className="type-headline-md" style={{ minWidth: 150, textAlign: 'center' }}>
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

            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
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

              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => onExportSingleMonth(selectedMonth)}
                disabled={isExporting}
                title={`Download ${monthNames[selectedMonth]} as PDF`}
              >
                <Download size={14} />
                <span>Download month</span>
              </button>
            </div>
          </div>

          {/* 12 Month Pill Selector */}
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
            onClickDay={handleDayClick}
            onClickEmptyPhoto={() => fileInputRef.current?.click()}
            uploadingProgress={uploadingProgress}
          />

          <div
            className="type-label-md"
            style={{
              color: 'var(--color-on-surface-variant)',
              textAlign: 'center',
            }}
          >
            Click any day to add a personal date
          </div>
        </div>

        {/* Right: Inspector */}
        <aside className="inspector-stack">
          {/* Active Month Photo Controls */}
          <div className="atelier-card atelier-card-padded">
            <div className="inspector-section-title">
              <h3
                className="type-headline-md"
                style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}
              >
                <Frame size={18} style={{ color: 'var(--color-primary)' }} />
                <span>{monthNames[selectedMonth]} Photo</span>
              </h3>
              <span className="badge badge-pine type-mono-sm">
                {String(selectedMonth + 1).padStart(2, '0')}/12
              </span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadSingle(selectedMonth, file);
                e.target.value = '';
              }}
            />

            <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ flex: 1 }}
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingProgress !== undefined}
              >
                {uploadingProgress !== undefined ? (
                  <>
                    <Loader2 size={14} className="spin" />
                    <span>
                      {uploadingProgress > 0
                        ? `Uploading ${uploadingProgress}%`
                        : 'Uploading…'}
                    </span>
                  </>
                ) : (
                  <>
                    {getMonthImageSrc(slot) ? <Upload size={14} /> : <ImagePlus size={14} />}
                    <span>{getMonthImageSrc(slot) ? 'Replace photo' : 'Upload photo'}</span>
                  </>
                )}
              </button>
              {getMonthImageSrc(slot) && (
                <button
                  type="button"
                  className="btn btn-danger-ghost btn-sm"
                  onClick={() => onRemoveImage(selectedMonth)}
                  disabled={uploadingProgress !== undefined}
                  title="Remove photo"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="field">
                <span className="field-label type-label-md">Image fit</span>
                <div className="segmented-control">
                  {(['cover', 'contain'] as ImageFit[]).map((fit) => (
                    <button
                      key={fit}
                      type="button"
                      className={`segmented-btn ${slot.fit === fit ? 'is-active' : ''}`}
                      onClick={() => onUpdateMonth(selectedMonth, { fit })}
                    >
                      {fit === 'cover' ? 'Fill (Crop)' : 'Fit (Full image)'}
                    </button>
                  ))}
                </div>
              </div>

              {slot.fit === 'cover' && (
                <div className="field">
                  <span className="field-label type-label-md">Alignment</span>
                  <div className="segmented-control cols-3">
                    {(['top', 'center', 'bottom'] as FocalPoint[]).map((fp) => (
                      <button
                        key={fp}
                        type="button"
                        className={`segmented-btn ${slot.focalPoint === fp ? 'is-active' : ''}`}
                        onClick={() => onUpdateMonth(selectedMonth, { focalPoint: fp })}
                      >
                        {fp.charAt(0).toUpperCase() + fp.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="field">
                <label htmlFor="month-caption-input" className="field-label type-label-md">
                  Caption (optional)
                </label>
                <input
                  id="month-caption-input"
                  type="text"
                  className="input"
                  maxLength={70}
                  placeholder="e.g. Summer in Lisbon"
                  value={slot.caption}
                  onChange={(e) =>
                    onUpdateMonth(selectedMonth, { caption: e.target.value })
                  }
                />
              </div>
            </div>
          </div>

          {/* Month Holidays Summary */}
          <div className="atelier-card atelier-card-padded">
            <div className="inspector-section-title">
              <h3 className="type-title-md" style={{ margin: 0 }}>
                {monthNames[selectedMonth]} in {countryName}
              </h3>
              <span className="badge badge-terracotta type-mono-sm">
                {monthHolidays.length}
              </span>
            </div>

            {monthHolidays.length === 0 ? (
              <p
                className="type-body-md"
                style={{ margin: 0, color: 'var(--color-on-surface-variant)' }}
              >
                No public holidays or observances in {monthNames[selectedMonth]} {settings.year}.
              </p>
            ) : (
              <div className="holiday-list">
                {monthHolidays.map((h, i) => (
                  <div key={`${h.day}-${h.name}-${i}`} className="holiday-row">
                    <span className="type-mono-sm" style={{ color: 'var(--color-secondary)' }}>
                      {monthShortNames[selectedMonth]} {String(h.day).padStart(2, '0')}
                    </span>
                    <span style={{ flex: 1, marginLeft: 8 }}>{h.name}</span>
                    <span
                      className={`badge ${
                        h.kind === 'public' ? 'badge-terracotta' : 'badge-pine'
                      }`}
                    >
                      {h.kind === 'public' ? 'Public' : 'Date'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Compact Personal Dates Adder */}
          <PersonalDatesPanel
            year={settings.year}
            language={settings.language}
            countryName={countryName}
            personalDates={personalDates}
            holidays={monthHolidays}
            prefillDate={prefillDate ?? { month: selectedMonth, day: 1 }}
            onAddPersonalDate={onAddPersonalDate}
            onUpdatePersonalDate={onUpdatePersonalDate}
            onRemovePersonalDate={onRemovePersonalDate}
            onJumpToMonth={onSelectMonth}
            compact
          />
        </aside>
      </div>
    </section>
  );
};
