import React, { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Link2,
  Plus,
  Users,
  X,
} from 'lucide-react';
import type { StudioView } from '../types/calendar';
import {
  getCalendarShareUrl,
  type RecentCalendarEntry,
} from '../utils/calendarUrl';

interface ShareModalProps {
  calendarId: string;
  activeView: StudioView;
  recentCalendars: RecentCalendarEntry[];
  onClose: () => void;
  onCreateNew: () => void;
  onSwitchCalendar: (id: string) => void;
  onCopied: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  calendarId,
  activeView,
  recentCalendars,
  onClose,
  onCreateNew,
  onSwitchCalendar,
  onCopied,
}) => {
  const [copied, setCopied] = useState(false);
  const shareUrl = getCalendarShareUrl(calendarId, activeView);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onCopied();
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback selection copy
      const input = document.getElementById('share-calendar-url-input') as HTMLInputElement | null;
      if (input) {
        input.select();
        document.execCommand('copy');
        setCopied(true);
        onCopied();
        window.setTimeout(() => setCopied(false), 2200);
      }
    }
  };

  const otherRecent = recentCalendars.filter((c) => c.id !== calendarId);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card share-modal-card">
        <div className="share-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="share-modal-icon" aria-hidden="true">
              <Users size={18} />
            </div>
            <div>
              <h3 id="share-modal-title" className="type-headline-md" style={{ margin: 0 }}>
                Share &amp; Collaborate
              </h3>
              <p className="type-body-md" style={{ margin: 0, color: 'var(--color-on-surface-variant)' }}>
                Anyone with this link can view and edit live
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon-sm"
            onClick={onClose}
            aria-label="Close share dialog"
          >
            <X size={16} />
          </button>
        </div>

        <div className="share-url-section">
          <label htmlFor="share-calendar-url-input" className="type-label-md" style={{ color: 'var(--color-on-surface-variant)' }}>
            Calendar link
          </label>
          <div className="share-url-row">
            <div className="share-url-input-wrap">
              <Link2 size={14} className="share-url-icon" />
              <input
                id="share-calendar-url-input"
                type="text"
                readOnly
                className="input share-url-input type-mono-sm"
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
              />
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleCopy()}
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              <span>{copied ? 'Copied' : 'Copy link'}</span>
            </button>
          </div>
          <p className="type-label-md" style={{ margin: 0, color: 'var(--color-on-surface-variant)' }}>
            Photos, holidays, personal dates, and page styling persist automatically in the cloud.
          </p>
        </div>

        {otherRecent.length > 0 && (
          <div className="recent-calendars-section">
            <div className="type-label-md" style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--color-on-surface-variant)' }}>
              <Clock size={13} />
              <span>Recent calendars on this device</span>
            </div>
            <div className="recent-calendars-list">
              {otherRecent.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className="recent-calendar-item"
                  onClick={() => {
                    onSwitchCalendar(entry.id);
                    onClose();
                  }}
                >
                  <span className="recent-calendar-name">
                    {entry.title || `${entry.year} Calendar`}
                  </span>
                  <span className="type-mono-sm" style={{ color: 'var(--color-on-surface-variant)' }}>
                    {entry.year} · …{entry.id.slice(-6)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="share-modal-footer">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              onCreateNew();
              onClose();
            }}
          >
            <Plus size={15} />
            <span>Create new calendar</span>
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
