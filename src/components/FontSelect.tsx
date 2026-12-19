import React, { useEffect, useState } from 'react';
import {
  FONT_CATEGORIES,
  getFontCssStack,
  GOOGLE_FONT_OPTIONS,
} from '../utils/googleFonts';

interface FontSelectProps {
  id: string;
  label: string;
  value: string;
  sampleText: string;
  disabled?: boolean;
  onChange: (family: string) => void;
}

const CUSTOM_SENTINEL = '__custom__';

export const FontSelect: React.FC<FontSelectProps> = ({
  id,
  label,
  value,
  sampleText,
  disabled = false,
  onChange,
}) => {
  const isKnown = GOOGLE_FONT_OPTIONS.some(
    (f) => f.family.toLowerCase() === value.trim().toLowerCase()
  );
  const [customMode, setCustomMode] = useState(!isKnown);
  const [customInput, setCustomInput] = useState(!isKnown ? value : '');

  useEffect(() => {
    const known = GOOGLE_FONT_OPTIONS.some(
      (f) => f.family.toLowerCase() === value.trim().toLowerCase()
    );
    if (!known) {
      setCustomMode(true);
      setCustomInput(value);
    }
  }, [value]);

  const applyCustomFont = () => {
    const trimmed = customInput.trim();
    if (trimmed) {
      onChange(trimmed);
    }
  };

  return (
    <div className="field" style={{ opacity: disabled ? 0.55 : 1 }}>
      <label htmlFor={id} className="field-label type-label-md">
        <span>{label}</span>
        <span
          className="font-sample-preview"
          style={{ fontFamily: getFontCssStack(value) }}
          title={`Preview in ${value}`}
        >
          {sampleText}
        </span>
      </label>

      <select
        id={id}
        className="select"
        disabled={disabled}
        value={customMode ? CUSTOM_SENTINEL : value}
        onChange={(e) => {
          const next = e.target.value;
          if (next === CUSTOM_SENTINEL) {
            setCustomMode(true);
            setCustomInput(isKnown ? '' : value);
          } else {
            setCustomMode(false);
            onChange(next);
          }
        }}
      >
        {FONT_CATEGORIES.map((category) => (
          <optgroup key={category} label={category}>
            {GOOGLE_FONT_OPTIONS.filter((f) => f.category === category).map((f) => (
              <option key={f.family} value={f.family}>
                {f.family}
              </option>
            ))}
          </optgroup>
        ))}
        <option value={CUSTOM_SENTINEL}>Other Google Font…</option>
      </select>

      {customMode && (
        <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
          <input
            type="text"
            className="input"
            style={{ height: 34, fontSize: 13 }}
            placeholder="Type Google Font name (e.g. Syne)"
            value={customInput}
            disabled={disabled}
            onChange={(e) => setCustomInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                applyCustomFont();
              }
            }}
            onBlur={applyCustomFont}
          />
          <button
            type="button"
            className="btn btn-outline btn-sm"
            style={{ height: 34 }}
            disabled={disabled || !customInput.trim()}
            onClick={applyCustomFont}
          >
            Apply
          </button>
        </div>
      )}
    </div>
  );
};
