import React from 'react';
import {
  Calendar,
  CalendarDays,
  Cloud,
  CloudOff,
  Download,
  Grid,
  Heart,
  Loader2,
  Moon,
  Palette,
  Plus,
  Share2,
  Sun,
  Type,
} from 'lucide-react';
import type { StudioView } from '../types/calendar';
import type { SyncStatus } from '../utils/calendarSync';

export type { StudioView };

interface AtelierHeaderProps {
  activeView: StudioView;
  onChangeView: (view: StudioView) => void;
  uploadedCount: number;
  personalDateCount: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onExportPdf: () => void;
  isExporting: boolean;
  syncStatus: SyncStatus;
  onOpenShare: () => void;
  onCreateNewCalendar: () => void;
}

export const AtelierHeader: React.FC<AtelierHeaderProps> = ({
  activeView,
  onChangeView,
  uploadedCount,
  personalDateCount,
  theme,
  onToggleTheme,
  onExportPdf,
  isExporting,
  syncStatus,
  onOpenShare,
  onCreateNewCalendar,
}) => {
  const syncMeta = (() => {
    switch (syncStatus) {
      case 'loading':
        return { label: 'Loading…', className: 'sync-pill is-syncing', icon: <Loader2 size={12} className="spin" /> };
      case 'saving':
        return { label: 'Saving…', className: 'sync-pill is-syncing', icon: <Loader2 size={12} className="spin" /> };
      case 'offline':
        return { label: 'Offline', className: 'sync-pill is-offline', icon: <CloudOff size={12} /> };
      case 'error':
        return { label: 'Sync error', className: 'sync-pill is-error', icon: <CloudOff size={12} /> };
      default:
        return { label: 'Saved', className: 'sync-pill is-synced', icon: <Cloud size={12} /> };
    }
  })();

  return (
    <header className="atelier-header">
      <div className="atelier-header-inner">
        <div className="brand-mark">
          <div className="brand-seal" aria-hidden="true">
            <CalendarDays size={19} strokeWidth={1.9} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="brand-title">Easy Calendar</h1>
            <span className={syncMeta.className} title="Cloud sync status">
              {syncMeta.icon}
              <span>{syncMeta.label}</span>
            </span>
          </div>
        </div>

        <nav className="studio-tabs" aria-label="Calendar views">
          <button
            type="button"
            className={`studio-tab ${activeView === 'grid' ? 'is-active' : ''}`}
            onClick={() => onChangeView('grid')}
          >
            <Grid size={15} />
            <span>12 Months</span>
            <span className="badge badge-pine type-mono-sm" style={{ padding: '1px 7px' }}>
              {uploadedCount}/12
            </span>
          </button>
          <button
            type="button"
            className={`studio-tab ${activeView === 'preview' ? 'is-active' : ''}`}
            onClick={() => onChangeView('preview')}
          >
            <Calendar size={15} />
            <span>Preview</span>
          </button>
          <button
            type="button"
            className={`studio-tab ${activeView === 'colors' ? 'is-active' : ''}`}
            onClick={() => onChangeView('colors')}
          >
            <Palette size={15} />
            <span>Colors</span>
          </button>
          <button
            type="button"
            className={`studio-tab ${activeView === 'fonts' ? 'is-active' : ''}`}
            onClick={() => onChangeView('fonts')}
          >
            <Type size={15} />
            <span>Fonts</span>
          </button>
          <button
            type="button"
            className={`studio-tab ${activeView === 'dates' ? 'is-active' : ''}`}
            onClick={() => onChangeView('dates')}
          >
            <Heart size={15} />
            <span>Dates &amp; Holidays</span>
            {personalDateCount > 0 && (
              <span
                className="badge badge-burgundy type-mono-sm"
                style={{ padding: '1px 7px' }}
              >
                {personalDateCount}
              </span>
            )}
          </button>
        </nav>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-outline btn-icon"
            onClick={onCreateNewCalendar}
            title="Create a new calendar"
            aria-label="Create a new calendar"
          >
            <Plus size={16} />
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={onOpenShare}
            title="Share collaborative link"
          >
            <Share2 size={15} />
            <span>Share</span>
          </button>
          <button
            type="button"
            className="btn btn-outline btn-icon"
            onClick={onToggleTheme}
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onExportPdf}
            disabled={isExporting}
          >
            <Download size={16} />
            <span>{isExporting ? 'Generating PDF…' : 'Download PDF'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
