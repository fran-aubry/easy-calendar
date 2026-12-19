import React from 'react';
import { ImagePlus, Loader2 } from 'lucide-react';
import {
  getMonthImageSrc,
  type CalendarSettings,
  type HolidayEntry,
  type MonthSlot,
  type PersonalDate,
} from '../types/calendar';
import {
  buildMonthGrid,
  getMonthNames,
  getWeekdayLabels,
  isWeekendColumn,
} from '../utils/calendarMath';
import { getFontCssStack } from '../utils/googleFonts';
import { getDateIcon } from '../utils/dateIcons';
import { dayKey } from '../utils/holidays';
import { hexToRgba } from '../utils/pageColors';
import { DateStampIcon } from './DateStampIcon';

interface A4SpreadSheetProps {
  monthSlot: MonthSlot;
  settings: CalendarSettings;
  holidaysMap: Map<string, HolidayEntry[]>;
  personalDatesMap: Map<string, PersonalDate[]>;
  onClickDay?: (month: number, day: number) => void;
  onClickEmptyPhoto?: (monthIndex: number) => void;
  uploadingProgress?: number;
}

export const A4SpreadSheet: React.FC<A4SpreadSheetProps> = ({
  monthSlot,
  settings,
  holidaysMap,
  personalDatesMap,
  onClickDay,
  onClickEmptyPhoto,
  uploadingProgress,
}) => {
  const { monthIndex } = monthSlot;
  const { cells, rowCount } = buildMonthGrid(
    settings.year,
    monthIndex,
    settings.weekStartsOn
  );
  const monthNames = getMonthNames(settings.language);
  const monthLabel = monthNames[monthIndex];
  const weekdays = getWeekdayLabels(settings.weekStartsOn, settings.language);

  const monthFontFamily = getFontCssStack(settings.monthFont);
  const daysFontFamily = getFontCssStack(settings.daysFont);
  const numbersFontFamily = getFontCssStack(settings.numbersFont);
  const c = settings.colors;

  // Separate proportional A4 margins (A4 = 210mm x 297mm, midpoint = 148.5mm)
  const photoMarginX = (settings.photoMarginMm / 210) * 100;
  const photoMarginTop = (settings.photoMarginMm / 297) * 100;

  const calTopGapMm =
    settings.calendarMarginMm > 0
      ? Math.max(4, settings.calendarMarginMm * 0.65)
      : 3;
  const calMarginX = (settings.calendarMarginMm / 210) * 100;
  const calTop = ((148.5 + calTopGapMm) / 297) * 100;
  const calBottom = (settings.calendarMarginMm / 297) * 100;

  const monthImageSrc = getMonthImageSrc(monthSlot);

  const objectPosition =
    monthSlot.focalPoint === 'top'
      ? 'center top'
      : monthSlot.focalPoint === 'bottom'
        ? 'center bottom'
        : 'center center';

  const trimmedTitle = settings.editionTitle.trim();
  const showFooterName = settings.showCalendarName && trimmedTitle.length > 0;
  const showFooterPageNum = settings.showPageNumber;
  const showFooter = showFooterName || showFooterPageNum;
  const guideBorderColor = hexToRgba(c.monthHeaderColor, 0.28);
  const holidayPillBg = hexToRgba(c.holidayColor, 0.14);
  const observancePillBg = hexToRgba(c.observanceColor, 0.11);

  const showEmptyLines = settings.showEmptyCellLines;
  const hasDayAt = (row: number, col: number): boolean => {
    if (row < 0 || row >= rowCount || col < 0 || col >= 7) return false;
    return cells[row * 7 + col]?.day !== null;
  };

  return (
    <div className="a4-frame-wrapper">
      <div
        className="a4-paper"
        style={{
          backgroundColor: c.pageBackground,
          color: c.dayNumberColor,
        }}
        aria-label={`Preview for ${monthLabel} ${settings.year}`}
      >
        {/* Optional margin guides for each area */}
        {settings.showMarginGuides && settings.photoMarginMm > 0 && (
          <div
            className="a4-margin-guide"
            style={{
              top: `${photoMarginTop}%`,
              bottom: '50%',
              left: `${photoMarginX}%`,
              right: `${photoMarginX}%`,
              borderWidth: '1px',
              borderColor: guideBorderColor,
            }}
          />
        )}
        {settings.showMarginGuides && settings.calendarMarginMm > 0 && (
          <div
            className="a4-margin-guide"
            style={{
              top: `${calTop}%`,
              bottom: `${calBottom}%`,
              left: `${calMarginX}%`,
              right: `${calMarginX}%`,
              borderWidth: '1px',
              borderColor: guideBorderColor,
            }}
          />
        )}

        {/* TOP HALF: Photograph area with independent photo margin */}
        <div
          className="a4-content"
          style={{
            top: `${photoMarginTop}%`,
            bottom: '50%',
            left: `${photoMarginX}%`,
            right: `${photoMarginX}%`,
          }}
        >
          <div className="a4-top-half">
            <div
              className="a4-photo-mat"
              onClick={() => {
                if (!monthImageSrc && uploadingProgress === undefined && onClickEmptyPhoto) {
                  onClickEmptyPhoto(monthIndex);
                }
              }}
              style={{
                cursor:
                  !monthImageSrc && uploadingProgress === undefined ? 'pointer' : 'default',
                borderRadius: settings.photoMarginMm === 0 ? '0px' : '4px',
                backgroundColor: c.pageBackground,
              }}
            >
              {monthImageSrc ? (
                <img
                  src={monthImageSrc}
                  alt={`${monthLabel} photo`}
                  style={{
                    objectFit: monthSlot.fit,
                    objectPosition,
                  }}
                />
              ) : (
                <div
                  className="a4-photo-placeholder"
                  style={{ color: c.weekdayColor }}
                >
                  <ImagePlus size={28} strokeWidth={1.5} />
                  <span style={{ fontSize: 12, fontWeight: 600 }}>
                    Add {monthLabel} photo
                  </span>
                  <span style={{ fontSize: 10, opacity: 0.8 }}>
                    Click to upload
                  </span>
                </div>
              )}

              {uploadingProgress !== undefined && (
                <div className="photo-upload-overlay" role="status" aria-live="polite">
                  <div className="photo-upload-pill">
                    <Loader2 size={15} className="spin" />
                    <span className="type-label-md">
                      {uploadingProgress > 0
                        ? `Uploading ${uploadingProgress}%`
                        : 'Uploading…'}
                    </span>
                  </div>
                  <div className="photo-upload-bar">
                    <div
                      className="photo-upload-bar-fill"
                      style={{ width: `${Math.max(8, uploadingProgress)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {monthSlot.caption.trim() && (
              <div
                className="a4-caption"
                style={{
                  fontFamily: monthFontFamily,
                  color: c.weekdayColor,
                  paddingRight: settings.photoMarginMm === 0 ? '2.5%' : 0,
                }}
              >
                {monthSlot.caption}
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM HALF: Days area with independent calendar margin */}
        <div
          className="a4-content"
          style={{
            top: `${calTop}%`,
            bottom: `${calBottom}%`,
            left: `${calMarginX}%`,
            right: `${calMarginX}%`,
          }}
        >
          <div className="a4-bottom-half" style={{ paddingTop: 0 }}>
            {settings.showMonthName && (
              <div
                className="a4-month-banner"
                style={{ borderBottomColor: c.monthHeaderColor }}
              >
                <div
                  className="a4-month-name"
                  style={{
                    fontFamily: monthFontFamily,
                    color: c.monthHeaderColor,
                  }}
                >
                  {monthLabel}
                </div>
              </div>
            )}

            <div className="a4-weekdays">
              {weekdays.map((label, colIdx) => {
                const isWknd = isWeekendColumn(colIdx, settings.weekStartsOn);
                return (
                  <div
                    key={`${colIdx}-${label}`}
                    className="a4-weekday"
                    style={{
                      fontFamily: daysFontFamily,
                      color: isWknd ? c.weekendColor : c.weekdayColor,
                      textAlign: settings.weekdayAlign,
                    }}
                  >
                    {label}
                  </div>
                );
              })}
            </div>

            <div
              className="a4-days-grid"
              style={{
                gridTemplateRows: `repeat(${rowCount}, minmax(0, 1fr))`,
                borderTop: showEmptyLines ? `1px solid ${c.gridLineColor}` : 'none',
                borderLeft: showEmptyLines ? `1px solid ${c.gridLineColor}` : 'none',
              }}
            >
              {cells.map((cell, idx) => {
                const r = Math.floor(idx / 7);
                const col = idx % 7;
                const showRightBorder = showEmptyLines || hasDayAt(r, col) || hasDayAt(r, col + 1);
                const showBottomBorder = showEmptyLines || hasDayAt(r, col) || hasDayAt(r + 1, col);
                const cellBorderStyle: React.CSSProperties = {
                  borderRightColor: showRightBorder ? c.gridLineColor : 'transparent',
                  borderBottomColor: showBottomBorder ? c.gridLineColor : 'transparent',
                  ...(!showEmptyLines && r === 0
                    ? {
                        borderTop: `1px solid ${hasDayAt(0, col) ? c.gridLineColor : 'transparent'}`,
                      }
                    : {}),
                  ...(!showEmptyLines && col === 0
                    ? {
                        borderLeft: `1px solid ${hasDayAt(r, 0) ? c.gridLineColor : 'transparent'}`,
                      }
                    : {}),
                };

                if (cell.day === null) {
                  return (
                    <div
                      key={idx}
                      className="a4-day-cell is-empty"
                      style={{
                        backgroundColor: c.emptyCellBg,
                        ...cellBorderStyle,
                      }}
                    />
                  );
                }

                const key = dayKey(monthIndex, cell.day);
                const holidays = holidaysMap.get(key) || [];
                const personals = personalDatesMap.get(key) || [];
                const hasPublicHoliday = holidays.some((h) => h.kind === 'public');

                const cellBg = hasPublicHoliday
                  ? c.holidayCellBg
                  : cell.isWeekend
                    ? c.weekendCellBg
                    : c.pageBackground;

                const dayNumColor = hasPublicHoliday
                  ? c.holidayColor
                  : cell.isWeekend
                    ? c.weekendColor
                    : c.dayNumberColor;

                const labels: Array<{
                  text: string;
                  bg: string;
                  fg: string;
                }> = [];

                for (const p of personals) {
                  labels.push({
                    text: p.title,
                    bg:
                      p.accent === 'pine'
                        ? '#04442C'
                        : p.accent === 'terracotta'
                          ? '#994626'
                          : '#5F2B2D',
                    fg: '#FFFFFF',
                  });
                }
                for (const h of holidays) {
                  labels.push({
                    text: h.name,
                    bg: h.kind === 'public' ? holidayPillBg : observancePillBg,
                    fg: h.kind === 'public' ? c.holidayColor : c.observanceColor,
                  });
                }

                const dayIcons = personals
                  .map((p) => getDateIcon(p.icon))
                  .filter((ic): ic is NonNullable<typeof ic> => ic !== null)
                  .slice(0, 2);

                return (
                  <div
                    key={idx}
                    className="a4-day-cell"
                    style={{
                      backgroundColor: cellBg,
                      ...cellBorderStyle,
                    }}
                    title={`Click to add a personal date on ${monthLabel} ${cell.day}`}
                    onClick={() => onClickDay?.(monthIndex, cell.day!)}
                  >
                    <div className="a4-day-top">
                      <span
                        className="a4-day-num"
                        style={{
                          fontFamily: numbersFontFamily,
                          color: dayNumColor,
                        }}
                      >
                        {cell.day}
                      </span>
                      {dayIcons.length === 0 &&
                        (holidays.length > 0 || personals.length > 0) && (
                          <span className="a4-day-markers">
                            {hasPublicHoliday && (
                              <span
                                className="a4-dot"
                                style={{ backgroundColor: c.holidayColor }}
                              />
                            )}
                            {!hasPublicHoliday && holidays.length > 0 && (
                              <span
                                className="a4-dot"
                                style={{ backgroundColor: c.observanceColor }}
                              />
                            )}
                            {personals.slice(0, 2).map((p) => (
                              <span
                                key={p.id}
                                className={`a4-dot a4-dot-personal-${p.accent}`}
                              />
                            ))}
                          </span>
                        )}
                    </div>

                    {labels.length > 0 && (
                      <div className="a4-day-events">
                        {labels.map((lbl, i) => (
                          <div
                            key={i}
                            className="a4-event-label"
                            style={{
                              fontFamily: daysFontFamily,
                              backgroundColor: lbl.bg,
                              color: lbl.fg,
                            }}
                            title={lbl.text}
                          >
                            {lbl.text}
                          </div>
                        ))}
                      </div>
                    )}

                    {dayIcons.length > 0 && (
                      <span className="a4-day-stamps">
                        {dayIcons.map((ic, i) => (
                          <DateStampIcon
                            key={`${ic.id}-${i}`}
                            src={ic.src}
                            alt={ic.label}
                            color={c.dayNumberColor}
                            className={`a4-day-stamp ${dayIcons.length > 1 ? 'is-compact' : ''}`}
                          />
                        ))}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {showFooter && (
              <div
                className="a4-sheet-footer"
                style={{ color: c.weekdayColor }}
              >
                <span>{showFooterName ? trimmedTitle : ''}</span>
                <span>
                  {showFooterPageNum
                    ? `${String(monthIndex + 1).padStart(2, '0')} / 12`
                    : ''}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
