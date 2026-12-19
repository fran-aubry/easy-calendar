import type {
  CalendarSettings,
  HolidayEntry,
  MonthSlot,
  PersonalDate,
} from '../types/calendar';
import {
  buildMonthGrid,
  getMonthNames,
  getWeekdayLabels,
  isWeekendColumn,
  MONTH_NAMES,
} from './calendarMath';
import { getFontCssStack, waitForFontsReady } from './googleFonts';
import { getDateIcon } from './dateIcons';
import { dayKey } from './holidays';
import { getFullQualityImage, getJpegExifOrientation } from './imageProcessor';
import { hexToRgba } from './pageColors';
import { fetchPhotoAsDataUrl } from './storageUpload';
import type { jsPDF as JsPdfInstance } from 'jspdf';

const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
const HALF_HEIGHT_MM = A4_HEIGHT_MM / 2;
const RENDER_DPI = 300; // Full 300 DPI print quality (2480 x 3508 px)
const PX_PER_MM = RENDER_DPI / 25.4;

function renderNativeImageFallback(
  img: HTMLImageElement,
  format: 'PNG' | 'JPEG'
): string {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const canvas = document.createElement('canvas');
  canvas.width = srcW;
  canvas.height = srcH;
  const ctx = canvas.getContext('2d')!;
  if (format === 'JPEG') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, srcW, srcH);
  }
  ctx.drawImage(img, 0, 0, srcW, srcH);
  const out =
    format === 'PNG'
      ? canvas.toDataURL('image/png')
      : canvas.toDataURL('image/jpeg', 0.98);
  canvas.width = 0;
  canvas.height = 0;
  return out;
}

function renderCaptionStripToPng(
  caption: string,
  widthMm: number,
  heightMm: number,
  photoMarginMm: number,
  monthFontStack: string,
  textColor: string,
  bgColor: string
): string {
  const mm = (val: number) => val * PX_PER_MM;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(mm(widthMm)));
  canvas.height = Math.max(1, Math.round(mm(heightMm)));
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.font = `italic 400 ${mm(3.1)}px ${monthFontStack}`;
  ctx.fillStyle = textColor;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const captionPadRight = photoMarginMm === 0 ? mm(5) : 0;
  const safeCaption =
    wrapTextLines(ctx, caption.trim(), canvas.width - captionPadRight)[0] || '';
  ctx.fillText(safeCaption, canvas.width - captionPadRight, canvas.height * 0.62);

  const out = canvas.toDataURL('image/png');
  canvas.width = 0;
  canvas.height = 0;
  return out;
}

function renderEmptyTopPlateToPng(
  photoMatXMm: number,
  photoMatYMm: number,
  photoMatWMm: number,
  photoMatHMm: number,
  matRadiusMm: number,
  monthLabel: string,
  year: number,
  monthFontStack: string,
  bgColor: string,
  textColor: string
): string {
  const mm = (val: number) => val * PX_PER_MM;
  const widthPx = Math.round(A4_WIDTH_MM * PX_PER_MM);
  const halfPagePx = Math.round(HALF_HEIGHT_MM * PX_PER_MM);
  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = halfPagePx;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, widthPx, halfPagePx);

  ctx.save();
  drawRoundedRectPath(
    ctx,
    mm(photoMatXMm),
    mm(photoMatYMm),
    mm(photoMatWMm),
    mm(photoMatHMm),
    mm(matRadiusMm)
  );
  ctx.clip();
  drawEmptyPhotoPlate(
    ctx,
    mm(photoMatXMm),
    mm(photoMatYMm),
    mm(photoMatWMm),
    mm(photoMatHMm),
    monthLabel,
    year,
    monthFontStack,
    bgColor,
    textColor,
    mm
  );
  ctx.restore();

  const out = canvas.toDataURL('image/png');
  canvas.width = 0;
  canvas.height = 0;
  return out;
}

async function addTopHalfToPdf(
  pdf: JsPdfInstance,
  slot: MonthSlot,
  settings: CalendarSettings
): Promise<void> {
  const monthNames = getMonthNames(settings.language);
  const localizedMonthName = monthNames[slot.monthIndex] || MONTH_NAMES[slot.monthIndex];
  const monthFontStack = getFontCssStack(settings.monthFont);
  const colors = settings.colors;

  const photoMarginMm = settings.photoMarginMm;
  const photoAreaX = photoMarginMm;
  const photoAreaY = photoMarginMm;
  const photoAreaW = Math.max(40, A4_WIDTH_MM - photoMarginMm * 2);
  const photoAreaH = Math.max(30, HALF_HEIGHT_MM - photoMarginMm);

  const hasCaption = slot.caption.trim().length > 0;
  const captionAreaH = hasCaption ? 5.5 : 0;
  const photoMatX = photoAreaX;
  const photoMatY = photoAreaY;
  const photoMatW = photoAreaW;
  const photoMatH = Math.max(20, photoAreaH - captionAreaH);
  const matRadius = photoMarginMm === 0 ? 0 : 1.4;

  let sourceDataUrl: string | null = null;
  if (slot.imageUrl) {
    try {
      sourceDataUrl = await fetchPhotoAsDataUrl(slot.imageUrl, slot.storagePath);
    } catch (err) {
      console.error(
        'Could not fetch full-resolution photo from Firebase Storage (check bucket CORS configuration):',
        err
      );
      sourceDataUrl = null;
    }
  } else {
    sourceDataUrl = getFullQualityImage(slot.imageDataUrl);
  }
  let drewImage = false;

  if (sourceDataUrl) {
    try {
      const img = await loadImage(sourceDataUrl);
      const srcW = img.naturalWidth || img.width;
      const srcH = img.naturalHeight || img.height;
      const imgAspect = srcW / srcH;
      const boxAspect = photoMatW / photoMatH;

      let drawW = photoMatW;
      let drawH = photoMatH;
      let drawX = photoMatX;
      let drawY = photoMatY;

      if (slot.fit === 'cover') {
        if (imgAspect > boxAspect) {
          drawH = photoMatH;
          drawW = photoMatH * imgAspect;
          drawX = photoMatX + (photoMatW - drawW) / 2;
          drawY = photoMatY;
        } else {
          drawW = photoMatW;
          drawH = photoMatW / imgAspect;
          drawX = photoMatX;
          if (slot.focalPoint === 'top') {
            drawY = photoMatY;
          } else if (slot.focalPoint === 'bottom') {
            drawY = photoMatY + (photoMatH - drawH);
          } else {
            drawY = photoMatY + (photoMatH - drawH) / 2;
          }
        }
      } else {
        // contain
        if (imgAspect > boxAspect) {
          drawW = photoMatW;
          drawH = photoMatW / imgAspect;
          drawX = photoMatX;
          drawY = photoMatY + (photoMatH - drawH) / 2;
        } else {
          drawH = photoMatH;
          drawW = photoMatH * imgAspect;
          drawX = photoMatX + (photoMatW - drawW) / 2;
          drawY = photoMatY;
        }
      }

      // Embed the original PNG/JPEG directly into the PDF without canvas downscaling or re-compression
      let embedDataUrl: string;
      let embedFormat: 'PNG' | 'JPEG';
      if (sourceDataUrl.startsWith('data:image/png;base64,')) {
        embedDataUrl = sourceDataUrl;
        embedFormat = 'PNG';
      } else if (
        sourceDataUrl.startsWith('data:image/jpeg;base64,') &&
        getJpegExifOrientation(sourceDataUrl) === 1
      ) {
        embedDataUrl = sourceDataUrl;
        embedFormat = 'JPEG';
      } else if (sourceDataUrl.startsWith('data:image/jpeg;base64,')) {
        // Bake EXIF orientation at full native resolution
        embedDataUrl = renderNativeImageFallback(img, 'JPEG');
        embedFormat = 'JPEG';
      } else {
        // WebP / other browser-decoded formats -> lossless native-resolution PNG
        embedDataUrl = renderNativeImageFallback(img, 'PNG');
        embedFormat = 'PNG';
      }

      pdf.saveGraphicsState();
      try {
        if (matRadius > 0) {
          pdf.roundedRect(photoMatX, photoMatY, photoMatW, photoMatH, matRadius, matRadius, null);
        } else {
          pdf.rect(photoMatX, photoMatY, photoMatW, photoMatH, null);
        }
        pdf.clip();
        pdf.discardPath();

        try {
          pdf.addImage(embedDataUrl, embedFormat, drawX, drawY, drawW, drawH, undefined, 'FAST');
        } catch {
          // Fallback for unusual PNG variants (e.g. 16-bit/interlaced): re-encode at full native resolution
          const safePng = renderNativeImageFallback(img, 'PNG');
          pdf.addImage(safePng, 'PNG', drawX, drawY, drawW, drawH, undefined, 'FAST');
        }
      } finally {
        pdf.restoreGraphicsState();
      }
      drewImage = true;
    } catch {
      drewImage = false;
    }
  }

  if (!drewImage) {
    const emptyPng = renderEmptyTopPlateToPng(
      photoMatX,
      photoMatY,
      photoMatW,
      photoMatH,
      matRadius,
      localizedMonthName,
      settings.year,
      monthFontStack,
      colors.pageBackground,
      colors.weekdayColor
    );
    pdf.addImage(emptyPng, 'PNG', 0, 0, A4_WIDTH_MM, HALF_HEIGHT_MM, undefined, 'FAST');
  }

  if (hasCaption) {
    const captionPng = renderCaptionStripToPng(
      slot.caption,
      photoAreaW,
      captionAreaH,
      photoMarginMm,
      monthFontStack,
      colors.weekdayColor,
      colors.pageBackground
    );
    pdf.addImage(
      captionPng,
      'PNG',
      photoAreaX,
      photoMatY + photoMatH,
      photoAreaW,
      captionAreaH,
      undefined,
      'FAST'
    );
  }
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 6) {
    const n = parseInt(clean, 16);
    if (Number.isFinite(n)) {
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
  }
  return [255, 255, 255];
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image for PDF'));
    img.src = src;
  });
}

function createTintedStampCanvas(
  img: HTMLImageElement,
  tintColor: string
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width || 160;
  c.height = img.naturalHeight || img.height || 160;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0, c.width, c.height);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = tintColor;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = '';

  const pushBrokenWord = (word: string) => {
    let chunk = '';
    for (const ch of word) {
      if (chunk && ctx.measureText(chunk + ch).width > maxWidth) {
        lines.push(chunk);
        chunk = ch;
      } else {
        chunk += ch;
      }
    }
    if (chunk) {
      current = chunk;
    }
  };

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else if (!current) {
      // Single word wider than maxWidth — break within the word so it stays inside the box
      pushBrokenWord(word);
    } else {
      lines.push(current);
      current = '';
      if (ctx.measureText(word).width <= maxWidth) {
        current = word;
      } else {
        pushBrokenWord(word);
      }
    }
  }

  if (current) {
    lines.push(current);
  }
  return lines;
}

function renderBottomCalendarHalfToPng(
  slot: MonthSlot,
  settings: CalendarSettings,
  holidaysMap: Map<string, HolidayEntry[]>,
  personalDatesMap: Map<string, PersonalDate[]>,
  iconImagesMap: Map<string, CanvasImageSource>
): string {
  const widthPx = Math.round(A4_WIDTH_MM * PX_PER_MM);
  const halfPagePx = Math.round(HALF_HEIGHT_MM * PX_PER_MM);
  const mm = (val: number) => val * PX_PER_MM;

  const monthNames = getMonthNames(settings.language);
  const localizedMonthName = monthNames[slot.monthIndex] || MONTH_NAMES[slot.monthIndex];
  const monthFontStack = getFontCssStack(settings.monthFont);
  const daysFontStack = getFontCssStack(settings.daysFont);
  const numbersFontStack = getFontCssStack(settings.numbersFont);
  const colors = settings.colors;
  const holidayPillBg = hexToRgba(colors.holidayColor, 0.14);
  const observancePillBg = hexToRgba(colors.observanceColor, 0.11);

  // ==========================
  // BOTTOM HALF: CALENDAR GRID (always 300 DPI lossless PNG for razor-sharp text & grid lines)
  // ==========================
  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = halfPagePx;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = colors.pageBackground;
  ctx.fillRect(0, 0, widthPx, halfPagePx);

  const calMarginPx = mm(settings.calendarMarginMm);
  const calTopGapMm =
    settings.calendarMarginMm > 0
      ? Math.max(4, settings.calendarMarginMm * 0.65)
      : 3;
  const contentX = calMarginPx;
  const contentW = Math.max(mm(40), widthPx - calMarginPx * 2);
  const bottomStartY = mm(calTopGapMm);
  const bottomEndY = halfPagePx - calMarginPx;
  const bottomAvailH = Math.max(mm(40), bottomEndY - bottomStartY);

  // Month Banner (optional via showMonthName toggle)
  let weekdayHeaderY = bottomStartY + mm(1.0);
  if (settings.showMonthName) {
    const bannerH = mm(12.5);
    const bannerBaselineY = bottomStartY + mm(8.4);

    ctx.save();
    ctx.font = `600 ${mm(9.5)}px ${monthFontStack}`;
    ctx.fillStyle = colors.monthHeaderColor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(localizedMonthName, contentX, bannerBaselineY);

    // Horizontal rule under banner
    const ruleY = bottomStartY + bannerH - mm(1.2);
    ctx.strokeStyle = colors.monthHeaderColor;
    ctx.lineWidth = mm(0.5);
    ctx.beginPath();
    ctx.moveTo(contentX, ruleY);
    ctx.lineTo(contentX + contentW, ruleY);
    ctx.stroke();
    ctx.restore();

    weekdayHeaderY = bottomStartY + bannerH + mm(1.8);
  }

  // Weekday Headers
  const weekdayHeaderH = mm(6.2);
  const weekdays = getWeekdayLabels(settings.weekStartsOn, settings.language);
  const colW = contentW / 7;

  ctx.save();
  ctx.font = `600 ${mm(2.8)}px ${daysFontStack}`;
  ctx.textAlign = settings.weekdayAlign;
  ctx.textBaseline = 'middle';
  for (let c = 0; c < 7; c++) {
    ctx.fillStyle = isWeekendColumn(c, settings.weekStartsOn)
      ? colors.weekendColor
      : colors.weekdayColor;
    const textX =
      settings.weekdayAlign === 'center'
        ? contentX + c * colW + colW / 2
        : settings.weekdayAlign === 'right'
          ? contentX + (c + 1) * colW - mm(1.6)
          : contentX + c * colW + mm(1.6);
    ctx.fillText(
      weekdays[c].toUpperCase(),
      textX,
      weekdayHeaderY + weekdayHeaderH / 2
    );
  }
  ctx.restore();

  // Optional footer based on showCalendarName and showPageNumber toggles
  const trimmedTitle = settings.editionTitle.trim();
  const showFooterName = settings.showCalendarName && trimmedTitle.length > 0;
  const showFooterPageNum = settings.showPageNumber;
  const showFooter = showFooterName || showFooterPageNum;
  const footerH = showFooter ? mm(5.8) : 0;
  const gridY = weekdayHeaderY + weekdayHeaderH + mm(0.8);
  const gridH = Math.max(mm(30), bottomStartY + bottomAvailH - footerH - gridY);

  // Calendar Cells
  const { cells, rowCount } = buildMonthGrid(
    settings.year,
    slot.monthIndex,
    settings.weekStartsOn
  );
  const rowH = gridH / rowCount;

  // Draw cell backgrounds & content
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const r = Math.floor(i / 7);
    const c = i % 7;
    const cx = contentX + c * colW;
    const cy = gridY + r * rowH;

    if (cell.day === null) {
      ctx.fillStyle = colors.emptyCellBg;
      ctx.fillRect(cx, cy, colW, rowH);
      continue;
    }

    const key = dayKey(slot.monthIndex, cell.day);
    const holidays = holidaysMap.get(key) || [];
    const personals = personalDatesMap.get(key) || [];
    const hasPublicHoliday = holidays.some((h) => h.kind === 'public');

    if (hasPublicHoliday) {
      ctx.fillStyle = colors.holidayCellBg;
    } else if (cell.isWeekend) {
      ctx.fillStyle = colors.weekendCellBg;
    } else {
      ctx.fillStyle = colors.pageBackground;
    }
    ctx.fillRect(cx, cy, colW, rowH);

    // Day number
    const padX = mm(1.5);
    const padY = mm(1.5);
    ctx.save();
    // Hard clip to cell bounds so text can never spill outside the box
    ctx.beginPath();
    ctx.rect(cx, cy, colW, rowH);
    ctx.clip();

    ctx.font = `600 ${mm(3.4)}px ${numbersFontStack}`;
    ctx.fillStyle = hasPublicHoliday
      ? colors.holidayColor
      : cell.isWeekend
        ? colors.weekendColor
        : colors.dayNumberColor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(String(cell.day), cx + padX, cy + padY);

    // Bottom-right hand-drawn date stamp(s) OR top-right marker dots
    const dayStampImgs: CanvasImageSource[] = [];
    for (const p of personals) {
      const iconMeta = getDateIcon(p.icon);
      if (!iconMeta) continue;
      const loadedImg = iconImagesMap.get(iconMeta.id);
      if (loadedImg) {
        dayStampImgs.push(loadedImg);
        if (dayStampImgs.length >= 2) break;
      }
    }

    let bottomStampReserveY = cy + rowH - mm(1.0);
    if (dayStampImgs.length > 0) {
      const stampSize =
        dayStampImgs.length === 1
          ? Math.min(mm(7.2), rowH * 0.36, colW * 0.34)
          : Math.min(mm(5.4), rowH * 0.28, colW * 0.25);
      const stampGap = mm(0.6);
      const stampY = cy + rowH - mm(0.9) - stampSize;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      for (let s = 0; s < dayStampImgs.length; s++) {
        const idxFromRight = dayStampImgs.length - 1 - s;
        const stampX =
          cx + colW - padX - stampSize - idxFromRight * (stampSize + stampGap);
        ctx.drawImage(dayStampImgs[s], stampX, stampY, stampSize, stampSize);
      }
      bottomStampReserveY = stampY - mm(0.6);
    } else {
      const dotColors: string[] = [];
      if (hasPublicHoliday) {
        dotColors.push(colors.holidayColor);
      } else if (holidays.length > 0) {
        dotColors.push(colors.observanceColor);
      }
      for (const p of personals.slice(0, 2)) {
        dotColors.push(
          p.accent === 'pine'
            ? '#04442C'
            : p.accent === 'terracotta'
              ? '#994626'
              : '#5F2B2D'
        );
      }

      const dotR = mm(0.75);
      let dotX = cx + colW - padX - dotR;
      const dotY = cy + padY + mm(1.5);
      for (let d = dotColors.length - 1; d >= 0; d--) {
        ctx.fillStyle = dotColors[d];
        ctx.beginPath();
        ctx.arc(dotX, dotY, dotR, 0, Math.PI * 2);
        ctx.fill();
        dotX -= mm(2.1);
      }
    }

    // Multi-line wrapped event pills inside the cell
    const pillItems: Array<{ text: string; bg: string; fg: string }> = [];
    for (const p of personals) {
      pillItems.push({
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
      pillItems.push({
        text: h.name,
        bg: h.kind === 'public' ? holidayPillBg : observancePillBg,
        fg: h.kind === 'public' ? colors.holidayColor : colors.observanceColor,
      });
    }

    if (pillItems.length > 0) {
      const eventStartY = cy + padY + mm(4.3);
      const bottomLimitY = Math.max(eventStartY + mm(3.2), bottomStampReserveY);
      const availH = Math.max(0, bottomLimitY - eventStartY);
      const maxPillW = Math.max(mm(6), colW - padX * 2);
      const pillPadX = mm(0.9);
      const maxTextW = Math.max(mm(4), maxPillW - pillPadX * 2);

      // Step font size down if needed so full wrapped text fits inside the box without cutoff
      const fontCandidatesMm = [2.25, 2.05, 1.9, 1.75, 1.6, 1.45, 1.3];
      let chosenFontMm = fontCandidatesMm[fontCandidatesMm.length - 1];
      let chosenLayout: Array<{
        item: { text: string; bg: string; fg: string };
        lines: string[];
        pillH: number;
      }> = [];
      let chosenLineH = 0;
      let chosenPillPadY = 0;
      let chosenPillGap = 0;

      for (const candidateMm of fontCandidatesMm) {
        const fontSize = mm(candidateMm);
        const lineH = fontSize * 1.24;
        const pillPadY = mm(Math.max(0.45, candidateMm * 0.25));
        const pillGap = mm(Math.max(0.5, candidateMm * 0.32));
        ctx.font = `500 ${fontSize}px ${daysFontStack}`;

        const layout: typeof chosenLayout = [];
        let totalH = 0;
        for (let idx = 0; idx < pillItems.length; idx++) {
          const item = pillItems[idx];
          const lines = wrapTextLines(ctx, item.text, maxTextW);
          const pillH = lines.length * lineH + pillPadY * 2;
          layout.push({ item, lines, pillH });
          totalH += pillH + (idx > 0 ? pillGap : 0);
        }

        chosenFontMm = candidateMm;
        chosenLayout = layout;
        chosenLineH = lineH;
        chosenPillPadY = pillPadY;
        chosenPillGap = pillGap;

        if (totalH <= availH) {
          break;
        }
      }

      const fontSize = mm(chosenFontMm);
      ctx.font = `500 ${fontSize}px ${daysFontStack}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';

      let curY = eventStartY;
      for (const entry of chosenLayout) {
        const remainingH = bottomLimitY - curY;
        if (remainingH < chosenLineH + chosenPillPadY) break;

        const maxLinesThatFit = Math.max(
          1,
          Math.floor((remainingH - chosenPillPadY * 2) / chosenLineH)
        );
        const visibleLines = entry.lines.slice(0, maxLinesThatFit);
        const pillH = visibleLines.length * chosenLineH + chosenPillPadY * 2;

        drawRoundedRectPath(ctx, cx + padX, curY, maxPillW, pillH, mm(0.6));
        ctx.fillStyle = entry.item.bg;
        ctx.fill();

        ctx.fillStyle = entry.item.fg;
        for (let lineIdx = 0; lineIdx < visibleLines.length; lineIdx++) {
          const textY = curY + chosenPillPadY + lineIdx * chosenLineH + (chosenLineH - fontSize) * 0.4;
          ctx.fillText(visibleLines[lineIdx], cx + padX + pillPadX, textY);
        }

        curY += pillH + chosenPillGap;
      }
    }
    ctx.restore();
  }

  // Crisp Grid Lines
  ctx.save();
  ctx.strokeStyle = colors.gridLineColor;
  ctx.lineWidth = mm(0.28);

  if (settings.showEmptyCellLines) {
    // Outer rectangle
    ctx.strokeRect(contentX, gridY, contentW, gridH);

    // Vertical lines
    for (let c = 1; c < 7; c++) {
      const x = contentX + c * colW;
      ctx.beginPath();
      ctx.moveTo(x, gridY);
      ctx.lineTo(x, gridY + gridH);
      ctx.stroke();
    }

    // Horizontal lines
    for (let r = 1; r < rowCount; r++) {
      const y = gridY + r * rowH;
      ctx.beginPath();
      ctx.moveTo(contentX, y);
      ctx.lineTo(contentX + contentW, y);
      ctx.stroke();
    }
  } else {
    // Only draw grid segments bordering at least one active day cell
    ctx.lineCap = 'square';
    const hasDayAt = (row: number, col: number): boolean => {
      if (row < 0 || row >= rowCount || col < 0 || col >= 7) return false;
      return cells[row * 7 + col]?.day !== null;
    };

    // Horizontal runs (rows 0..rowCount)
    for (let r = 0; r <= rowCount; r++) {
      const y = gridY + r * rowH;
      let runStart: number | null = null;
      for (let c = 0; c <= 7; c++) {
        const needsLine = c < 7 && (hasDayAt(r - 1, c) || hasDayAt(r, c));
        if (needsLine && runStart === null) {
          runStart = c;
        } else if (!needsLine && runStart !== null) {
          ctx.beginPath();
          ctx.moveTo(contentX + runStart * colW, y);
          ctx.lineTo(contentX + c * colW, y);
          ctx.stroke();
          runStart = null;
        }
      }
    }

    // Vertical runs (columns 0..7)
    for (let c = 0; c <= 7; c++) {
      const x = contentX + c * colW;
      let runStart: number | null = null;
      for (let r = 0; r <= rowCount; r++) {
        const needsLine = r < rowCount && (hasDayAt(r, c - 1) || hasDayAt(r, c));
        if (needsLine && runStart === null) {
          runStart = r;
        } else if (!needsLine && runStart !== null) {
          ctx.beginPath();
          ctx.moveTo(x, gridY + runStart * rowH);
          ctx.lineTo(x, gridY + r * rowH);
          ctx.stroke();
          runStart = null;
        }
      }
    }
  }
  ctx.restore();

  // Optional footer based on showCalendarName and showPageNumber toggles
  if (showFooter) {
    ctx.save();
    const footerBaselineY = bottomEndY - mm(0.6);
    ctx.font = `500 ${mm(2.2)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = colors.weekdayColor;
    ctx.textBaseline = 'alphabetic';

    if (showFooterName) {
      ctx.textAlign = 'left';
      ctx.fillText(trimmedTitle, contentX, footerBaselineY);
    }

    if (showFooterPageNum) {
      ctx.textAlign = 'right';
      ctx.fillText(
        `${String(slot.monthIndex + 1).padStart(2, '0')} / 12`,
        contentX + contentW,
        footerBaselineY
      );
    }
    ctx.restore();
  }

  const bottomPng = canvas.toDataURL('image/png');
  canvas.width = 0;
  canvas.height = 0;

  return bottomPng;
}

function drawEmptyPhotoPlate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  monthLabel: string,
  year: number,
  monthFontStack: string,
  bgColor: string,
  textColor: string,
  mm: (val: number) => number
) {
  ctx.fillStyle = bgColor;
  ctx.fillRect(x, y, w, h);

  ctx.fillStyle = textColor;
  ctx.font = `500 ${mm(5.5)}px ${monthFontStack}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${monthLabel} ${year}`, x + w / 2, y + h / 2);
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

export async function exportCalendarPdf(options: {
  months: MonthSlot[];
  settings: CalendarSettings;
  holidaysMap: Map<string, HolidayEntry[]>;
  personalDatesMap: Map<string, PersonalDate[]>;
  monthIndices?: number[];
  onProgress?: (current: number, total: number, monthName: string) => void;
}): Promise<string> {
  const {
    months,
    settings,
    holidaysMap,
    personalDatesMap,
    monthIndices = Array.from({ length: 12 }, (_, i) => i),
    onProgress,
  } = options;

  // Ensure selected Google Fonts are loaded before rendering
  await waitForFontsReady([
    settings.monthFont,
    settings.daysFont,
    settings.numbersFont,
  ]);

  // Preload & tint any hand-drawn line-contour date icons to match the page ink color
  const iconImagesMap = new Map<string, CanvasImageSource>();
  const uniqueIcons = new Map<string, string>();
  for (const list of personalDatesMap.values()) {
    for (const pd of list) {
      const meta = getDateIcon(pd.icon);
      if (meta && !uniqueIcons.has(meta.id)) {
        uniqueIcons.set(meta.id, meta.src);
      }
    }
  }
  await Promise.all(
    Array.from(uniqueIcons.entries()).map(async ([id, src]) => {
      try {
        const img = await loadImage(src);
        iconImagesMap.set(id, createTintedStampCanvas(img, settings.colors.dayNumberColor));
      } catch {
        // Skip icon gracefully if unavailable
      }
    })
  );

  const monthNames = getMonthNames(settings.language);

  // Dynamically import jsPDF only when exporting to keep initial bundle lean
  const { jsPDF } = await import('jspdf');

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const total = monthIndices.length;
  const [bgR, bgG, bgB] = hexToRgb(settings.colors.pageBackground);

  for (let i = 0; i < total; i++) {
    const mIdx = monthIndices[i];
    onProgress?.(i + 1, total, monthNames[mIdx] || MONTH_NAMES[mIdx]);
    await nextFrame();

    if (i > 0) {
      pdf.addPage('a4', 'portrait');
    }

    // Solid vector page backing prevents any subpixel seam between top & bottom halves
    pdf.setFillColor(bgR, bgG, bgB);
    pdf.rect(0, 0, A4_WIDTH_MM, A4_HEIGHT_MM, 'F');

    await addTopHalfToPdf(pdf, months[mIdx], settings);

    const bottomPng = renderBottomCalendarHalfToPng(
      months[mIdx],
      settings,
      holidaysMap,
      personalDatesMap,
      iconImagesMap
    );
    pdf.addImage(
      bottomPng,
      'PNG',
      0,
      HALF_HEIGHT_MM,
      A4_WIDTH_MM,
      HALF_HEIGHT_MM,
      undefined,
      'FAST'
    );
  }

  const slugCountry = settings.countryCode.toLowerCase();
  const fileName =
    total === 1
      ? `calendar-${settings.year}-${MONTH_NAMES[monthIndices[0]].toLowerCase()}-${slugCountry}.pdf`
      : `calendar-${settings.year}-${slugCountry}-a4.pdf`;

  pdf.save(fileName);
  return fileName;
}
