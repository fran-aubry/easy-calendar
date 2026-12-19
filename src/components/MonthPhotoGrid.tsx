import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  ImagePlus,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  getMonthImageSrc,
  type HolidayEntry,
  type MonthSlot,
  type PersonalDate,
} from '../types/calendar';
import { getMonthNames } from '../utils/calendarMath';

interface MonthPhotoGridProps {
  months: MonthSlot[];
  language: string;
  selectedMonth: number;
  holidaysByMonth: Map<number, HolidayEntry[]>;
  personalDatesByMonth: Map<number, PersonalDate[]>;
  onSelectMonth: (monthIndex: number) => void;
  onOpenPreview: (monthIndex: number) => void;
  onUploadSingle: (monthIndex: number, file: File) => void;
  onUploadMultiple: (files: File[]) => void;
  onRemoveImage: (monthIndex: number) => void;
  onSwapMonths: (fromIndex: number, toIndex: number) => void;
  onLoadSamples: () => void;
  onClearAllImages: () => void;
  isProcessingImages: boolean;
  uploadingMonths: Record<number, number>;
}

export const MonthPhotoGrid: React.FC<MonthPhotoGridProps> = ({
  months,
  language,
  selectedMonth,
  holidaysByMonth,
  personalDatesByMonth,
  onSelectMonth,
  onOpenPreview,
  onUploadSingle,
  onUploadMultiple,
  onRemoveImage,
  onSwapMonths,
  onLoadSamples,
  onClearAllImages,
  isProcessingImages,
  uploadingMonths,
}) => {
  const bulkInputRef = useRef<HTMLInputElement | null>(null);
  const singleInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [isBulkDragging, setIsBulkDragging] = useState(false);
  const [dragSourceMonth, setDragSourceMonth] = useState<number | null>(null);
  const [dragOverMonth, setDragOverMonth] = useState<number | null>(null);

  const uploadedCount = months.filter((m) => Boolean(getMonthImageSrc(m))).length;
  const activeUploadCount = Object.keys(uploadingMonths).length;
  const monthNames = getMonthNames(language);

  const handleBulkFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const imageFiles = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length > 0) {
      onUploadMultiple(imageFiles);
    }
  };

  return (
    <section aria-label="Monthly photos">
      <div className="section-header">
        <div>
          <h2 className="type-headline-lg">Monthly Photos</h2>
          <p className="type-body-md">
            Upload a photo for each month. Drag cards to reorder, or click a month to preview its page.
          </p>
        </div>
        <div className="section-actions">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={onLoadSamples}
            disabled={isProcessingImages}
          >
            <Sparkles size={14} />
            <span>Load sample photos</span>
          </button>
          {uploadedCount > 0 && (
            <button
              type="button"
              className="btn btn-danger-ghost btn-sm"
              onClick={onClearAllImages}
              disabled={isProcessingImages}
            >
              <Trash2 size={14} />
              <span>Clear photos</span>
            </button>
          )}
        </div>
      </div>

      {/* Bulk Dropzone */}
      <div
        className={`bulk-dropzone ${isBulkDragging ? 'is-dragging' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setIsBulkDragging(true);
        }}
        onDragLeave={() => setIsBulkDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsBulkDragging(false);
          handleBulkFiles(e.dataTransfer.files);
        }}
      >
        <div className="bulk-dropzone-left">
          <div className="bulk-dropzone-icon">
            {isProcessingImages ? (
              <Loader2 size={19} className="spin" />
            ) : (
              <Upload size={19} />
            )}
          </div>
          <div>
            <div className="type-label-lg" style={{ color: 'var(--color-on-surface)' }}>
              {activeUploadCount > 0
                ? `Uploading ${activeUploadCount} photo${activeUploadCount > 1 ? 's' : ''}…`
                : isProcessingImages
                  ? 'Loading photos…'
                  : 'Drop up to 12 photos here'}
            </div>
            <div className="type-body-md" style={{ color: 'var(--color-on-surface-variant)' }}>
              JPG, PNG, or WebP
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <input
            ref={bulkInputRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              handleBulkFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => bulkInputRef.current?.click()}
            disabled={isProcessingImages}
          >
            <ImagePlus size={15} />
            <span>Select photos ({uploadedCount}/12)</span>
          </button>
        </div>
      </div>

      {/* 4-Column Month Grid */}
      <div className="month-grid">
        {months.map((slot) => {
          const idx = slot.monthIndex;
          const monthHolidays = holidaysByMonth.get(idx) || [];
          const publicCount = monthHolidays.filter((h) => h.kind === 'public').length;
          const personalCount = (personalDatesByMonth.get(idx) || []).length;
          const isSelected = selectedMonth === idx;
          const isDragTarget = dragOverMonth === idx && dragSourceMonth !== idx;

          const objectPos =
            slot.focalPoint === 'top'
              ? 'center top'
              : slot.focalPoint === 'bottom'
                ? 'center bottom'
                : 'center center';

          const slotImageSrc = getMonthImageSrc(slot);
          const uploadPercent = uploadingMonths[idx];
          const isUploading = uploadPercent !== undefined;

          return (
            <article
              key={idx}
              className={`month-card ${isSelected ? 'is-selected' : ''} ${
                isDragTarget ? 'is-drag-target' : ''
              }`}
              draggable={Boolean(slotImageSrc) && !isUploading}
              onDragStart={() => setDragSourceMonth(idx)}
              onDragEnd={() => {
                setDragSourceMonth(null);
                setDragOverMonth(null);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverMonth(idx);
              }}
              onDragLeave={() => {
                if (dragOverMonth === idx) setDragOverMonth(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverMonth(null);
                if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                  const file = Array.from(e.dataTransfer.files).find((f) =>
                    f.type.startsWith('image/')
                  );
                  if (file) onUploadSingle(idx, file);
                } else if (dragSourceMonth !== null && dragSourceMonth !== idx) {
                  onSwapMonths(dragSourceMonth, idx);
                }
                setDragSourceMonth(null);
              }}
              onClick={() => onSelectMonth(idx)}
            >
              <input
                ref={(el) => {
                  singleInputRefs.current[idx] = el;
                }}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadSingle(idx, file);
                  e.target.value = '';
                }}
              />

              <div
                className="month-card-mat"
                onClick={(e) => {
                  if (!slotImageSrc && !isUploading) {
                    e.stopPropagation();
                    singleInputRefs.current[idx]?.click();
                  }
                }}
              >
                {slotImageSrc ? (
                  <>
                    <img
                      src={slotImageSrc}
                      alt={`${monthNames[idx]} photo`}
                      style={{
                        objectFit: slot.fit,
                        objectPosition: objectPos,
                      }}
                    />
                    {!isUploading && (
                      <div
                        className="month-card-overlay"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {idx > 0 && (
                          <button
                            type="button"
                            className="mat-action-btn"
                            title={`Swap with ${monthNames[idx - 1]}`}
                            onClick={() => onSwapMonths(idx, idx - 1)}
                          >
                            <ArrowLeft size={13} />
                          </button>
                        )}
                        {idx < 11 && (
                          <button
                            type="button"
                            className="mat-action-btn"
                            title={`Swap with ${monthNames[idx + 1]}`}
                            onClick={() => onSwapMonths(idx, idx + 1)}
                          >
                            <ArrowRight size={13} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="mat-action-btn"
                          title="Replace photo"
                          onClick={() => singleInputRefs.current[idx]?.click()}
                        >
                          <Upload size={13} />
                        </button>
                        <button
                          type="button"
                          className="mat-action-btn is-danger"
                          title="Remove photo"
                          onClick={() => onRemoveImage(idx)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="month-card-empty">
                    <ImagePlus size={22} strokeWidth={1.6} />
                    <span className="type-label-md">Add photo</span>
                  </div>
                )}

                {isUploading && (
                  <div
                    className="photo-upload-overlay"
                    role="status"
                    aria-live="polite"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="photo-upload-pill">
                      <Loader2 size={15} className="spin" />
                      <span className="type-label-md">
                        {uploadPercent > 0 ? `Uploading ${uploadPercent}%` : 'Uploading…'}
                      </span>
                    </div>
                    <div className="photo-upload-bar">
                      <div
                        className="photo-upload-bar-fill"
                        style={{ width: `${Math.max(8, uploadPercent)}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="month-card-meta">
                <h3 className="month-card-title type-title-md">
                  <span className="month-card-num type-mono-sm">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span>{monthNames[idx]}</span>
                </h3>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ padding: '3px 7px', fontSize: 12 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenPreview(idx);
                  }}
                  title={`Preview ${monthNames[idx]}`}
                >
                  <Eye size={13} />
                  <span>Preview</span>
                </button>
              </div>

              <div className="month-card-footer">
                <div className="month-dots">
                  {publicCount > 0 && (
                    <span className="badge badge-terracotta">
                      <span
                        className="badge-dot"
                        style={{ backgroundColor: 'var(--color-secondary)' }}
                      />
                      {publicCount} holiday{publicCount > 1 ? 's' : ''}
                    </span>
                  )}
                  {personalCount > 0 && (
                    <span className="badge badge-burgundy">
                      <span
                        className="badge-dot"
                        style={{ backgroundColor: 'var(--color-tertiary)' }}
                      />
                      {personalCount} personal
                    </span>
                  )}
                  {publicCount === 0 && personalCount === 0 && (
                    <span className="type-label-md" style={{ color: 'var(--color-outline)' }}>
                      No marked dates
                    </span>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
