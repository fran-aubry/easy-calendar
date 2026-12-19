import React, { useEffect, useState } from 'react';
import { Ban, Calendar, Heart, Plus, Sparkles, Trash2 } from 'lucide-react';
import type {
  HolidayEntry,
  PersonalDate,
  PersonalDateAccent,
  PersonalDateIcon,
} from '../types/calendar';
import { getDaysInMonth, getMonthNames, getMonthShortNames } from '../utils/calendarMath';
import { DATE_ICONS, getDateIcon, suggestDateIcon } from '../utils/dateIcons';
import { DateStampIcon } from './DateStampIcon';

interface PersonalDatesPanelProps {
  year: number;
  language: string;
  countryName: string;
  personalDates: PersonalDate[];
  holidays: HolidayEntry[];
  prefillDate?: { month: number; day: number } | null;
  onAddPersonalDate: (date: Omit<PersonalDate, 'id'>) => void;
  onUpdatePersonalDate: (id: string, patch: Partial<Omit<PersonalDate, 'id'>>) => void;
  onRemovePersonalDate: (id: string) => void;
  onJumpToMonth?: (monthIndex: number) => void;
  compact?: boolean;
}

const ACCENT_OPTIONS: Array<{
  value: PersonalDateAccent;
  label: string;
  swatch: string;
}> = [
  { value: 'burgundy', label: 'Red', swatch: '#5F2B2D' },
  { value: 'pine', label: 'Green', swatch: '#04442C' },
  { value: 'terracotta', label: 'Orange', swatch: '#994626' },
];

export const PersonalDatesPanel: React.FC<PersonalDatesPanelProps> = ({
  year,
  language,
  countryName,
  personalDates,
  holidays,
  prefillDate,
  onAddPersonalDate,
  onUpdatePersonalDate,
  onRemovePersonalDate,
  onJumpToMonth,
  compact = false,
}) => {
  const [month, setMonth] = useState<number>(prefillDate?.month ?? 0);
  const [day, setDay] = useState<number>(prefillDate?.day ?? 1);
  const [title, setTitle] = useState('');
  const [accent, setAccent] = useState<PersonalDateAccent>('burgundy');
  const [icon, setIcon] = useState<PersonalDateIcon | null>(null);
  const [iconManuallyChosen, setIconManuallyChosen] = useState(false);
  const [editingIconForId, setEditingIconForId] = useState<string | null>(null);

  useEffect(() => {
    if (prefillDate) {
      setMonth(prefillDate.month);
      setDay(prefillDate.day);
    }
  }, [prefillDate]);

  const maxDay = getDaysInMonth(year, month);
  const safeDay = Math.min(day, maxDay);
  const monthNames = getMonthNames(language);
  const monthShortNames = getMonthShortNames(language);

  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle);
    if (!iconManuallyChosen) {
      const suggested = suggestDateIcon(nextTitle);
      setIcon(suggested);
    }
  };

  const handleSelectFormIcon = (nextIcon: PersonalDateIcon | null) => {
    setIcon(nextIcon);
    setIconManuallyChosen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = title.trim();
    if (!cleaned) return;
    onAddPersonalDate({
      month,
      day: safeDay,
      title: cleaned,
      accent,
      icon,
    });
    setTitle('');
    setIcon(null);
    setIconManuallyChosen(false);
  };

  const sortedPersonal = [...personalDates].sort(
    (a, b) => a.month - b.month || a.day - b.day
  );

  const sortedHolidays = [...holidays].sort(
    (a, b) => a.month - b.month || a.day - b.day
  );

  const getSwatchColor = (a: PersonalDateAccent) => {
    if (a === 'pine') return '#04442C';
    if (a === 'terracotta') return '#994626';
    return '#5F2B2D';
  };

  const selectedIconMeta = getDateIcon(icon);

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: compact ? '1fr' : 'repeat(auto-fit, minmax(340px, 1fr))',
        gap: 'var(--gutter-lg)',
        alignItems: 'start',
      }}
    >
      {/* Personal Dates Card */}
      <div className="atelier-card atelier-card-padded">
        <div className="inspector-section-title">
          <h3 className="type-headline-md" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Heart size={18} style={{ color: 'var(--color-tertiary)' }} />
            <span>Personal Dates</span>
          </h3>
          <span className="badge badge-burgundy type-mono-sm">
            {personalDates.length}
          </span>
        </div>

        <p
          className="type-body-md"
          style={{ margin: '0 0 16px', color: 'var(--color-on-surface-variant)' }}
        >
          Add birthdays, anniversaries, or special occasions with a hand-drawn botanical stamp.
        </p>

        <form onSubmit={handleSubmit} className="personal-date-form" style={{ marginBottom: 18 }}>
          <div className="field">
            <label htmlFor="pd-month" className="field-label type-label-md">
              Month
            </label>
            <select
              id="pd-month"
              className="select"
              value={month}
              onChange={(e) => {
                const nextMonth = Number(e.target.value);
                setMonth(nextMonth);
                const nextMax = getDaysInMonth(year, nextMonth);
                if (day > nextMax) setDay(nextMax);
              }}
            >
              {monthNames.map((name, idx) => (
                <option key={`${idx}-${name}`} value={idx}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="pd-day" className="field-label type-label-md">
              Day
            </label>
            <select
              id="pd-day"
              className="select type-mono-sm"
              value={safeDay}
              onChange={(e) => setDay(Number(e.target.value))}
            >
              {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label htmlFor="pd-title" className="field-label type-label-md">
              Label
            </label>
            <input
              id="pd-title"
              type="text"
              className="input"
              maxLength={40}
              placeholder="e.g. Mom's Birthday, Wedding Anniversary"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
            />
          </div>

          {/* Hand-drawn Illustration Picker */}
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <div className="field-label type-label-md">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Sparkles size={13} style={{ color: 'var(--color-secondary)' }} />
                Illustration (optional)
              </span>
              <span style={{ color: 'var(--color-on-surface-variant)', fontWeight: 400 }}>
                {selectedIconMeta ? selectedIconMeta.label : 'None'}
              </span>
            </div>
            <div
              className={`date-icon-grid ${compact ? 'is-compact' : ''}`}
              role="radiogroup"
              aria-label="Date illustration"
            >
              <button
                type="button"
                role="radio"
                aria-checked={icon === null}
                aria-label="No illustration"
                title="No illustration"
                className={`date-icon-tile is-none ${icon === null ? 'is-active' : ''}`}
                onClick={() => handleSelectFormIcon(null)}
              >
                <Ban size={15} />
              </button>
              {DATE_ICONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={icon === opt.id}
                  aria-label={opt.label}
                  title={opt.label}
                  className={`date-icon-tile ${icon === opt.id ? 'is-active' : ''}`}
                  onClick={() => handleSelectFormIcon(opt.id)}
                >
                  <DateStampIcon src={opt.src} alt={opt.label} className="date-icon-tile-img" />
                </button>
              ))}
            </div>
          </div>

          <div
            style={{
              gridColumn: '1 / -1',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div className="accent-picker" role="radiogroup" aria-label="Color">
              <span className="type-label-md" style={{ color: 'var(--color-on-surface-variant)' }}>
                Color:
              </span>
              {ACCENT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={accent === opt.value}
                  aria-label={opt.label}
                  title={opt.label}
                  className={`accent-swatch ${accent === opt.value ? 'is-active' : ''}`}
                  style={{ backgroundColor: opt.swatch }}
                  onClick={() => setAccent(opt.value)}
                />
              ))}
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={!title.trim()}
            >
              <Plus size={15} />
              <span>Add date</span>
            </button>
          </div>
        </form>

        {sortedPersonal.length === 0 ? (
          <div
            style={{
              padding: '20px 14px',
              textAlign: 'center',
              borderRadius: 'var(--radius-md)',
              border: '1px dashed var(--color-outline-variant)',
              color: 'var(--color-on-surface-variant)',
            }}
          >
            No personal dates yet. Add one above or click any day in the preview.
          </div>
        ) : (
          <div className="date-list">
            {sortedPersonal.map((item) => {
              const iconMeta = getDateIcon(item.icon);
              const isEditingThis = editingIconForId === item.id;
              return (
                <div key={item.id} className="date-item-wrap">
                  <div className="date-item">
                    <div
                      className="date-item-main"
                      style={{ cursor: onJumpToMonth ? 'pointer' : 'default' }}
                      onClick={() => onJumpToMonth?.(item.month)}
                    >
                      <span
                        className="date-item-badge"
                        style={{ backgroundColor: getSwatchColor(item.accent) }}
                      >
                        {monthShortNames[item.month]} {String(item.day).padStart(2, '0')}
                      </span>
                      {iconMeta && (
                        <DateStampIcon
                          src={iconMeta.src}
                          alt={iconMeta.label}
                          title={iconMeta.label}
                          className="date-item-icon-img"
                        />
                      )}
                      <div style={{ minWidth: 0 }}>
                        <div className="date-item-title">{item.title}</div>
                        <div className="date-item-sub">
                          {monthNames[item.month]} {item.day}, {year}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                      <button
                        type="button"
                        className={`btn btn-ghost btn-icon-sm ${isEditingThis ? 'is-active-icon-btn' : ''}`}
                        aria-label={`Change illustration for ${item.title}`}
                        title={iconMeta ? `Change illustration (${iconMeta.label})` : 'Add illustration'}
                        onClick={() =>
                          setEditingIconForId((prev) => (prev === item.id ? null : item.id))
                        }
                      >
                        <Sparkles size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-icon-sm"
                        aria-label={`Remove ${item.title}`}
                        title="Remove date"
                        onClick={() => {
                          if (isEditingThis) setEditingIconForId(null);
                          onRemovePersonalDate(item.id);
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {isEditingThis && (
                    <div className="date-item-icon-drawer">
                      <div className="date-icon-grid is-compact" role="radiogroup" aria-label={`Choose illustration for ${item.title}`}>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={!item.icon}
                          aria-label="No illustration"
                          title="No illustration"
                          className={`date-icon-tile is-none ${!item.icon ? 'is-active' : ''}`}
                          onClick={() => {
                            onUpdatePersonalDate(item.id, { icon: null });
                            setEditingIconForId(null);
                          }}
                        >
                          <Ban size={14} />
                        </button>
                        {DATE_ICONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            role="radio"
                            aria-checked={item.icon === opt.id}
                            aria-label={opt.label}
                            title={opt.label}
                            className={`date-icon-tile ${item.icon === opt.id ? 'is-active' : ''}`}
                            onClick={() => {
                              onUpdatePersonalDate(item.id, { icon: opt.id });
                              setEditingIconForId(null);
                            }}
                          >
                            <DateStampIcon src={opt.src} alt={opt.label} className="date-icon-tile-img" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Country Holidays Overview Card */}
      {!compact && (
        <div className="atelier-card atelier-card-padded">
          <div className="inspector-section-title">
            <h3 className="type-headline-md" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Calendar size={18} style={{ color: 'var(--color-secondary)' }} />
              <span>
                {countryName} · {year}
              </span>
            </h3>
            <span className="badge badge-terracotta type-mono-sm">
              {sortedHolidays.length}
            </span>
          </div>
          <p
            className="type-body-md"
            style={{ margin: '0 0 16px', color: 'var(--color-on-surface-variant)' }}
          >
            Public holidays and observances marked on your calendar.
          </p>

          {sortedHolidays.length === 0 ? (
            <div
              style={{
                padding: '20px 14px',
                textAlign: 'center',
                borderRadius: 'var(--radius-md)',
                border: '1px dashed var(--color-outline-variant)',
                color: 'var(--color-on-surface-variant)',
              }}
            >
              No holiday data available for this selection.
            </div>
          ) : (
            <div className="holiday-list" style={{ maxHeight: 'none', overflowY: 'visible' }}>
              {sortedHolidays.map((h, i) => (
                <div
                  key={`${h.month}-${h.day}-${h.name}-${i}`}
                  className="holiday-row"
                  style={{ cursor: onJumpToMonth ? 'pointer' : 'default' }}
                  onClick={() => onJumpToMonth?.(h.month)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <span
                      className="type-mono-sm"
                      style={{
                        color:
                          h.kind === 'public'
                            ? 'var(--color-secondary)'
                            : 'var(--color-primary)',
                        minWidth: 54,
                      }}
                    >
                      {monthShortNames[h.month]} {String(h.day).padStart(2, '0')}
                    </span>
                    <span
                      style={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        color: 'var(--color-on-surface)',
                      }}
                    >
                      {h.name}
                    </span>
                  </div>
                  <span
                    className={`badge ${
                      h.kind === 'public' ? 'badge-terracotta' : 'badge-pine'
                    }`}
                  >
                    {h.kind === 'public' ? 'Public' : 'Observance'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
