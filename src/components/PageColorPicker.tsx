import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, Pipette, X } from 'lucide-react';
import {
  isLightHexColor,
  normalizeHexColor,
  type ExistingColorEntry,
} from '../utils/pageColors';

interface PageColorPickerProps {
  label: string;
  value: string;
  existingColors: ExistingColorEntry[];
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onChange: (hex: string) => void;
}

const POPOVER_WIDTH = 252;

export const PageColorPicker: React.FC<PageColorPickerProps> = ({
  label,
  value,
  existingColors,
  isOpen,
  onToggle,
  onClose,
  onChange,
}) => {
  const canonicalValue = value.toUpperCase();
  const [hexDraft, setHexDraft] = useState(canonicalValue);
  const [hoveredColor, setHoveredColor] = useState<ExistingColorEntry | null>(null);
  const [alignRight, setAlignRight] = useState(false);

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const hexInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setHexDraft(canonicalValue);
  }, [canonicalValue]);

  useEffect(() => {
    if (!isOpen) {
      setHoveredColor(null);
      setHexDraft(canonicalValue);
    }
  }, [isOpen, canonicalValue]);

  useLayoutEffect(() => {
    if (!isOpen || !wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const wouldOverflowRight = rect.left + POPOVER_WIDTH > window.innerWidth - 16;
    const fitsAlignedRight = rect.right - POPOVER_WIDTH >= 16;
    setAlignRight(wouldOverflowRight && fitsAlignedRight);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const trimmedDraft = hexDraft.trim().replace(/^#/, '');
  const isDraftInvalid =
    trimmedDraft.length > 0 &&
    (!/^[0-9a-fA-F]*$/.test(trimmedDraft) || trimmedDraft.length > 6);

  const handleHexInputChange = (nextRaw: string) => {
    setHexDraft(nextRaw);
    const liveHex = normalizeHexColor(nextRaw, false);
    if (liveHex) {
      onChange(liveHex);
    }
  };

  const commitHexDraft = () => {
    const normalized = normalizeHexColor(hexDraft, true);
    if (normalized) {
      onChange(normalized);
      setHexDraft(normalized);
    } else {
      setHexDraft(canonicalValue);
    }
  };

  const activeExisting =
    existingColors.find((c) => c.hex.toUpperCase() === canonicalValue) ?? null;
  const inspectedColor = hoveredColor ?? activeExisting;

  return (
    <div ref={wrapRef} className="color-picker-wrap">
      <button
        ref={triggerRef}
        type="button"
        className={`color-picker-chip ${isOpen ? 'is-open' : ''}`}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={`${label}: ${canonicalValue}`}
        onClick={onToggle}
      >
        <span
          className="color-swatch-box"
          style={{ backgroundColor: canonicalValue }}
          aria-hidden="true"
        />
        <span className="color-picker-meta">
          <span className="color-picker-label">{label}</span>
          <span className="color-picker-hex type-mono-sm">{canonicalValue}</span>
        </span>
      </button>

      {isOpen && (
        <div
          className={`color-picker-popover ${alignRight ? 'is-align-right' : ''}`}
          role="dialog"
          aria-label={`Choose color for ${label}`}
        >
          <div className="color-popover-header">
            <span className="color-popover-title">{label}</span>
            <button
              type="button"
              className="color-popover-close"
              aria-label="Close color selector"
              onClick={onClose}
            >
              <X size={13} />
            </button>
          </div>

          <div className="color-popover-hex-row">
            <label
              className="color-popover-native-swatch"
              style={{ backgroundColor: canonicalValue }}
              title="Open color wheel"
            >
              <input
                type="color"
                className="color-swatch-input"
                aria-label={`Pick custom color for ${label}`}
                value={canonicalValue}
                onChange={(e) => {
                  const next = e.target.value.toUpperCase();
                  onChange(next);
                  setHexDraft(next);
                }}
              />
              <Pipette
                size={12}
                className="color-popover-pipette"
                style={{
                  color: isLightHexColor(canonicalValue) ? '#191C1A' : '#FFFFFF',
                }}
              />
            </label>

            <input
              ref={hexInputRef}
              type="text"
              className={`input color-popover-hex-input type-mono-sm ${
                isDraftInvalid ? 'is-invalid' : ''
              }`}
              aria-label={`${label} hex value`}
              placeholder="#04442C"
              maxLength={7}
              spellCheck={false}
              autoComplete="off"
              value={hexDraft}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => handleHexInputChange(e.target.value)}
              onBlur={commitHexDraft}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitHexDraft();
                }
              }}
            />
          </div>

          <div className="color-popover-section">
            <div className="color-popover-section-label">Existing colors</div>
            <div
              className="color-popover-swatches"
              role="listbox"
              aria-label="Existing calendar colors"
            >
              {existingColors.map((entry) => {
                const isSelected = entry.hex.toUpperCase() === canonicalValue;
                const checkColor = isLightHexColor(entry.hex) ? '#191C1A' : '#FFFFFF';
                const usage = entry.labels.join(', ');
                return (
                  <button
                    key={entry.hex}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    aria-label={`${entry.hex} — used by ${usage}`}
                    title={`${entry.hex} — ${usage}`}
                    className={`color-popover-swatch ${isSelected ? 'is-active' : ''}`}
                    style={{ backgroundColor: entry.hex }}
                    onMouseEnter={() => setHoveredColor(entry)}
                    onMouseLeave={() => setHoveredColor(null)}
                    onFocus={() => setHoveredColor(entry)}
                    onBlur={() => setHoveredColor(null)}
                    onClick={() => {
                      onChange(entry.hex);
                      setHexDraft(entry.hex);
                    }}
                  >
                    {isSelected && <Check size={13} strokeWidth={2.7} style={{ color: checkColor }} />}
                  </button>
                );
              })}
            </div>

            {inspectedColor && (
              <div
                className="color-popover-usage"
                title={`${inspectedColor.hex} — ${inspectedColor.labels.join(', ')}`}
              >
                <span className="type-mono-sm">{inspectedColor.hex}</span>
                <span>· {inspectedColor.labels.join(', ')}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
