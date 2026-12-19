import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Link2, RotateCcw } from 'lucide-react';
import {
  getMonthImageSrc,
  type CalendarSettings,
  type HolidayEntry,
  type MonthSlot,
  type PersonalDate,
} from './types/calendar';
import {
  createEmptyMonths,
  loadCalendarState,
  STORAGE_KEY,
} from './utils/storage';
import {
  addPersonalDateRemote,
  createDefaultSharedSettings,
  ensureCalendarInitialized,
  loadThemePreference,
  removePersonalDateRemote,
  resetCalendarRemote,
  sanitizeSharedSettings,
  saveCalendarSettingsRemote,
  saveMonthSlotRemote,
  saveMonthSlotsBatchRemote,
  saveThemePreference,
  subscribeToCalendar,
  updatePersonalDateRemote,
  type SharedCalendarSettings,
  type SyncStatus,
} from './utils/calendarSync';
import {
  generateCalendarId,
  getCalendarPath,
  getCalendarShareUrl,
  loadRecentCalendars,
  navigateToCalendar,
  parseCalendarRouteFromPath,
  recordRecentCalendar,
  type RecentCalendarEntry,
} from './utils/calendarUrl';
import {
  dayKey,
  getCountriesList,
  getCountryName,
  getDefaultWeekStartForCountry,
  getHolidaysForYear,
} from './utils/holidays';
import {
  ensureFirestoreSafeDataUrl,
  generateBotanicalSampleImage,
} from './utils/imageProcessor';
import {
  deleteCalendarPhoto,
  pickStorageSlotId,
  uploadCalendarPhoto,
} from './utils/storageUpload';
import { ensureGoogleFontLoaded } from './utils/googleFonts';
import { exportCalendarPdf } from './utils/pdfExporter';
import { AtelierHeader, type StudioView } from './components/AtelierHeader';
import { ColorsWorkbench } from './components/ColorsWorkbench';
import { EditionSetupBar } from './components/EditionSetupBar';
import { FontsWorkbench } from './components/FontsWorkbench';
import { MonthPhotoGrid } from './components/MonthPhotoGrid';
import { SpreadWorkbench } from './components/SpreadWorkbench';
import { PersonalDatesPanel } from './components/PersonalDatesPanel';
import { ShareModal } from './components/ShareModal';

const LEGACY_MIGRATION_FLAG = 'easy_calendar_migrated_v1';

function resolveInitialCalendar(): {
  id: string;
  view: StudioView;
  migrateLegacy: boolean;
} {
  const parsed = parseCalendarRouteFromPath(window.location.pathname);
  if (parsed) {
    if (!parsed.hasExplicitView) {
      navigateToCalendar(parsed.calendarId, parsed.view, true);
    }
    return { id: parsed.calendarId, view: parsed.view, migrateLegacy: false };
  }
  const newId = generateCalendarId();
  navigateToCalendar(newId, 'grid', true);
  return { id: newId, view: 'grid', migrateLegacy: true };
}

function getLegacyMigrationSeed(): {
  settings: SharedCalendarSettings;
  months: MonthSlot[];
  personalDates: PersonalDate[];
} | null {
  try {
    if (window.localStorage.getItem(LEGACY_MIGRATION_FLAG)) return null;
    if (!window.localStorage.getItem(STORAGE_KEY)) return null;
    const legacy = loadCalendarState();
    const hasContent =
      legacy.months.some((m) => Boolean(m.imageDataUrl) || m.caption.trim().length > 0) ||
      legacy.personalDates.length > 0 ||
      legacy.settings.editionTitle.trim().length > 0;
    if (!hasContent) return null;
    const { theme: _theme, ...sharedSettings } = legacy.settings;
    return {
      settings: sanitizeSharedSettings(sharedSettings),
      months: legacy.months,
      personalDates: legacy.personalDates,
    };
  } catch {
    return null;
  }
}

export const App: React.FC = () => {
  const initialRoute = useMemo(() => resolveInitialCalendar(), []);
  const [calendarId, setCalendarId] = useState<string>(initialRoute.id);
  const migrateLegacyRef = useRef<boolean>(initialRoute.migrateLegacy);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadThemePreference());
  const [sharedSettings, setSharedSettings] = useState<SharedCalendarSettings>(() =>
    createDefaultSharedSettings()
  );
  const [months, setMonths] = useState<MonthSlot[]>(() => createEmptyMonths());
  const [personalDates, setPersonalDates] = useState<PersonalDate[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('loading');
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isShareOpen, setIsShareOpen] = useState<boolean>(false);
  const [recentCalendars, setRecentCalendars] = useState<RecentCalendarEntry[]>(() =>
    loadRecentCalendars()
  );

  const [activeView, setActiveView] = useState<StudioView>(initialRoute.view);
  const [selectedMonth, setSelectedMonth] = useState<number>(0);
  const [isProcessingImages, setIsProcessingImages] = useState(false);
  const [uploadingMonths, setUploadingMonths] = useState<Record<number, number>>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [exportState, setExportState] = useState<{
    active: boolean;
    current: number;
    total: number;
    monthName: string;
  }>({ active: false, current: 0, total: 12, monthName: '' });

  // Refs for latest state and debounce / conflict management
  const calendarIdRef = useRef(calendarId);
  calendarIdRef.current = calendarId;
  const activeViewRef = useRef(activeView);
  activeViewRef.current = activeView;
  const sharedSettingsRef = useRef(sharedSettings);
  sharedSettingsRef.current = sharedSettings;
  const monthsRef = useRef(months);
  monthsRef.current = months;
  const personalDatesRef = useRef(personalDates);
  personalDatesRef.current = personalDates;

  const activeWritesRef = useRef(0);
  const calendarInitPromiseRef = useRef<Promise<void>>(Promise.resolve());
  const settingsTimerRef = useRef<number | null>(null);
  const pendingSettingsPayloadRef = useRef<{
    calendarId: string;
    settings: SharedCalendarSettings;
  } | null>(null);
  const monthTimersRef = useRef<Map<number, number>>(new Map());
  const pendingMonthPayloadsRef = useRef<Map<number, { calendarId: string; slot: MonthSlot }>>(
    new Map()
  );

  const countries = useMemo(() => getCountriesList(), []);

  const settings: CalendarSettings = useMemo(
    () => ({ ...sharedSettings, theme }),
    [sharedSettings, theme]
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveThemePreference(theme);
  }, [theme]);

  // Update document title dynamically
  useEffect(() => {
    const label = sharedSettings.editionTitle.trim()
      ? `${sharedSettings.editionTitle.trim()} — Easy Calendar`
      : `${sharedSettings.year} Calendar — Easy Calendar`;
    document.title = label;
  }, [sharedSettings.editionTitle, sharedSettings.year]);

  // Dynamically load selected Google Fonts for live preview
  useEffect(() => {
    void ensureGoogleFontLoaded(sharedSettings.monthFont);
    void ensureGoogleFontLoaded(sharedSettings.daysFont);
    void ensureGoogleFontLoaded(sharedSettings.numbersFont);
  }, [
    sharedSettings.monthFont,
    sharedSettings.daysFont,
    sharedSettings.numbersFont,
  ]);

  // Track recent calendars metadata locally (no images stored in localStorage)
  useEffect(() => {
    if (isInitialLoading) return;
    setRecentCalendars(
      recordRecentCalendar({
        id: calendarId,
        title: sharedSettings.editionTitle,
        year: sharedSettings.year,
      })
    );
  }, [calendarId, sharedSettings.editionTitle, sharedSettings.year, isInitialLoading]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const refreshIdleSyncStatus = useCallback(() => {
    const hasPendingTimers =
      settingsTimerRef.current !== null || monthTimersRef.current.size > 0;
    if (activeWritesRef.current === 0 && !hasPendingTimers) {
      setSyncStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'synced');
    }
  }, []);

  const runTrackedWrite = useCallback(
    async (fn: () => Promise<void>, errorToast?: string) => {
      activeWritesRef.current += 1;
      setSyncStatus('saving');
      try {
        await fn();
      } catch (err) {
        console.error('Firestore write failed:', err);
        setSyncStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error');
        if (errorToast) {
          showToast(errorToast);
        }
        return;
      } finally {
        activeWritesRef.current = Math.max(0, activeWritesRef.current - 1);
      }
      refreshIdleSyncStatus();
    },
    [refreshIdleSyncStatus, showToast]
  );

  // Flush any pending debounced edits (e.g. before switching calendars)
  const flushPendingDebouncedWrites = useCallback(() => {
    if (settingsTimerRef.current !== null) {
      window.clearTimeout(settingsTimerRef.current);
      settingsTimerRef.current = null;
      const payload = pendingSettingsPayloadRef.current;
      pendingSettingsPayloadRef.current = null;
      if (payload) {
        void runTrackedWrite(() =>
          saveCalendarSettingsRemote(payload.calendarId, payload.settings)
        );
      }
    }

    if (monthTimersRef.current.size > 0) {
      for (const timerId of monthTimersRef.current.values()) {
        window.clearTimeout(timerId);
      }
      monthTimersRef.current.clear();
      const entries = Array.from(pendingMonthPayloadsRef.current.values());
      pendingMonthPayloadsRef.current.clear();
      for (const entry of entries) {
        void runTrackedWrite(() => saveMonthSlotRemote(entry.calendarId, entry.slot));
      }
    }
  }, [runTrackedWrite]);

  // Listen to browser online/offline status
  useEffect(() => {
    const handleOnline = () => refreshIdleSyncStatus();
    const handleOffline = () => setSyncStatus('offline');
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [refreshIdleSyncStatus]);

  // Handle browser Back/Forward navigation between calendar URLs and tabs
  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseCalendarRouteFromPath(window.location.pathname);
      if (parsed) {
        if (!parsed.hasExplicitView) {
          navigateToCalendar(parsed.calendarId, parsed.view, true);
        }
        setActiveView(parsed.view);
        if (parsed.calendarId !== calendarIdRef.current) {
          flushPendingDebouncedWrites();
          setCalendarId(parsed.calendarId);
        }
      } else {
        const freshId = generateCalendarId();
        navigateToCalendar(freshId, 'grid', true);
        flushPendingDebouncedWrites();
        setActiveView('grid');
        setCalendarId(freshId);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [flushPendingDebouncedWrites]);

  // Subscribe to real-time Firestore updates for the active calendarId
  useEffect(() => {
    let cancelled = false;
    let receivedSettings = false;
    let receivedMonths = false;
    let receivedDates = false;

    const markReadyIfDone = () => {
      if (cancelled) return;
      if (receivedSettings && receivedMonths && receivedDates) {
        setIsInitialLoading(false);
        refreshIdleSyncStatus();
      }
    };

    setIsInitialLoading(true);
    setSyncStatus('loading');
    setSharedSettings(createDefaultSharedSettings());
    setMonths(createEmptyMonths());
    setPersonalDates([]);
    setSelectedMonth(0);

    // Initialize document in Firestore if this is a brand-new calendar URL
    const init = async () => {
      let seed:
        | {
            settings: SharedCalendarSettings;
            months: MonthSlot[];
            personalDates: PersonalDate[];
          }
        | undefined;
      if (migrateLegacyRef.current) {
        migrateLegacyRef.current = false;
        const legacySeed = getLegacyMigrationSeed();
        if (legacySeed) {
          // Ensure any legacy stored images fit within Firestore limits
          const safeMonths = await Promise.all(
            legacySeed.months.map(async (slot) => {
              if (!slot.imageDataUrl) return slot;
              const safeUrl = await ensureFirestoreSafeDataUrl(slot.imageDataUrl);
              return { ...slot, imageDataUrl: safeUrl };
            })
          );
          seed = { ...legacySeed, months: safeMonths };
        }
      }

      try {
        const { created } = await ensureCalendarInitialized(calendarId, seed);
        if (created && seed) {
          try {
            window.localStorage.setItem(LEGACY_MIGRATION_FLAG, calendarId);
          } catch {
            // ignore
          }
          if (!cancelled) {
            showToast('Your calendar is now saved to a shareable link');
          }
        }
      } catch (err) {
        console.error('Failed to initialize calendar:', err);
        if (!cancelled) {
          setSyncStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error');
          setIsInitialLoading(false);
          showToast('Could not connect to cloud sync');
        }
      }
    };

    const initPromise = init();
    calendarInitPromiseRef.current = initPromise;

    const unsubscribe = subscribeToCalendar(calendarId, {
      onSettings: (remoteSettings, meta) => {
        if (cancelled) return;
        receivedSettings = true;
        // Skip overwriting local settings while a local debounced write is still queued
        if (settingsTimerRef.current === null && meta.exists) {
          setSharedSettings(remoteSettings);
        }
        markReadyIfDone();
      },
      onMonths: (remoteMonths) => {
        if (cancelled) return;
        receivedMonths = true;
        setMonths((prev) => {
          if (monthTimersRef.current.size === 0) {
            return remoteMonths;
          }
          return remoteMonths.map((remoteSlot, idx) =>
            monthTimersRef.current.has(idx) ? prev[idx] : remoteSlot
          );
        });
        markReadyIfDone();
      },
      onPersonalDates: (remoteDates) => {
        if (cancelled) return;
        receivedDates = true;
        setPersonalDates(remoteDates);
        markReadyIfDone();
      },
      onError: (err) => {
        if (cancelled) return;
        console.error('Firestore listener error:', err);
        setSyncStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error');
        setIsInitialLoading(false);
      },
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [calendarId, refreshIdleSyncStatus, showToast]);

  // Compute holidays for selected country, year & language
  const holidaysMap = useMemo(
    () =>
      getHolidaysForYear(
        sharedSettings.countryCode,
        sharedSettings.year,
        sharedSettings.includeObservances,
        sharedSettings.language
      ),
    [
      sharedSettings.countryCode,
      sharedSettings.year,
      sharedSettings.includeObservances,
      sharedSettings.language,
    ]
  );

  const { holidaysByMonth, allHolidaysList, publicHolidayCount, observanceCount } =
    useMemo(() => {
      const byMonth = new Map<number, HolidayEntry[]>();
      const all: HolidayEntry[] = [];
      let pubCount = 0;
      let obsCount = 0;

      for (const entries of holidaysMap.values()) {
        for (const h of entries) {
          all.push(h);
          if (h.kind === 'public') pubCount++;
          else obsCount++;
          const list = byMonth.get(h.month) || [];
          list.push(h);
          byMonth.set(h.month, list);
        }
      }

      for (const list of byMonth.values()) {
        list.sort((a, b) => a.day - b.day);
      }

      return {
        holidaysByMonth: byMonth,
        allHolidaysList: all,
        publicHolidayCount: pubCount,
        observanceCount: obsCount,
      };
    }, [holidaysMap]);

  const { personalDatesMap, personalDatesByMonth } = useMemo(() => {
    const byKey = new Map<string, PersonalDate[]>();
    const byMonth = new Map<number, PersonalDate[]>();
    for (const pd of personalDates) {
      const k = dayKey(pd.month, pd.day);
      byKey.set(k, [...(byKey.get(k) || []), pd]);
      byMonth.set(pd.month, [...(byMonth.get(pd.month) || []), pd]);
    }
    return { personalDatesMap: byKey, personalDatesByMonth: byMonth };
  }, [personalDates]);

  const uploadedCount = useMemo(
    () => months.filter((m) => Boolean(getMonthImageSrc(m))).length,
    [months]
  );

  const scheduleSettingsSave = useCallback(
    (nextSettings: SharedCalendarSettings) => {
      const targetCalendarId = calendarIdRef.current;
      pendingSettingsPayloadRef.current = {
        calendarId: targetCalendarId,
        settings: nextSettings,
      };
      setSyncStatus('saving');

      if (settingsTimerRef.current !== null) {
        window.clearTimeout(settingsTimerRef.current);
      }

      settingsTimerRef.current = window.setTimeout(() => {
        settingsTimerRef.current = null;
        const payload = pendingSettingsPayloadRef.current;
        pendingSettingsPayloadRef.current = null;
        if (!payload) return;
        void runTrackedWrite(
          () => saveCalendarSettingsRemote(payload.calendarId, payload.settings),
          'Could not save calendar settings'
        );
      }, 220);
    },
    [runTrackedWrite]
  );

  const handleUpdateSettings = useCallback(
    (patch: Partial<CalendarSettings>) => {
      const { theme: nextTheme, ...sharedPatch } = patch;
      if (nextTheme) {
        setTheme(nextTheme);
      }
      if (Object.keys(sharedPatch).length === 0) return;

      const nextShared: SharedCalendarSettings = sanitizeSharedSettings({
        ...sharedSettingsRef.current,
        ...sharedPatch,
      });
      sharedSettingsRef.current = nextShared;
      setSharedSettings(nextShared);
      scheduleSettingsSave(nextShared);
    },
    [scheduleSettingsSave]
  );

  const handleCountryChange = useCallback(
    (countryCode: string) => {
      const weekStartsOn = getDefaultWeekStartForCountry(countryCode);
      const nextShared: SharedCalendarSettings = sanitizeSharedSettings({
        ...sharedSettingsRef.current,
        countryCode,
        weekStartsOn,
      });
      sharedSettingsRef.current = nextShared;
      setSharedSettings(nextShared);
      scheduleSettingsSave(nextShared);
    },
    [scheduleSettingsSave]
  );

  const handleUpdateMonth = useCallback(
    (monthIndex: number, patch: Partial<MonthSlot>) => {
      const targetCalendarId = calendarIdRef.current;
      const currentSlot = monthsRef.current[monthIndex];
      if (!currentSlot) return;

      const updatedSlot: MonthSlot = { ...currentSlot, ...patch, monthIndex };
      const nextMonths = monthsRef.current.map((m) =>
        m.monthIndex === monthIndex ? updatedSlot : m
      );
      monthsRef.current = nextMonths;
      setMonths(nextMonths);
      setSyncStatus('saving');

      pendingMonthPayloadsRef.current.set(monthIndex, {
        calendarId: targetCalendarId,
        slot: updatedSlot,
      });

      const prevTimer = monthTimersRef.current.get(monthIndex);
      if (prevTimer !== undefined) {
        window.clearTimeout(prevTimer);
      }

      const timer = window.setTimeout(() => {
        monthTimersRef.current.delete(monthIndex);
        const payload = pendingMonthPayloadsRef.current.get(monthIndex);
        pendingMonthPayloadsRef.current.delete(monthIndex);
        if (!payload) return;
        void runTrackedWrite(
          () => saveMonthSlotRemote(payload.calendarId, payload.slot),
          'Could not save month changes'
        );
      }, 280);
      monthTimersRef.current.set(monthIndex, timer);
    },
    [runTrackedWrite]
  );

  const handleUploadSingle = useCallback(
    async (monthIndex: number, file: File) => {
      setIsProcessingImages(true);
      setUploadingMonths((prev) => ({ ...prev, [monthIndex]: 0 }));
      const targetCalendarId = calendarIdRef.current;
      try {
        // Ensure parent calendar doc exists in Firestore before Storage upload
        await calendarInitPromiseRef.current;
        const currentSlot = monthsRef.current[monthIndex];
        if (!currentSlot) return;
        const previousStoragePath = currentSlot.storagePath;
        const slotId = pickStorageSlotId(
          monthIndex,
          previousStoragePath,
          monthsRef.current.map((m) => m.storagePath)
        );
        const { imageUrl, storagePath } = await uploadCalendarPhoto(
          targetCalendarId,
          slotId,
          file,
          (percent) => {
            setUploadingMonths((prev) =>
              prev[monthIndex] === percent ? prev : { ...prev, [monthIndex]: percent }
            );
          }
        );

        const latestSlot = monthsRef.current[monthIndex];
        if (!latestSlot) return;

        const nextSlot: MonthSlot = {
          ...latestSlot,
          imageDataUrl: null,
          imageUrl,
          storagePath,
          fileName: file.name,
        };
        const nextMonths = monthsRef.current.map((m) =>
          m.monthIndex === monthIndex ? nextSlot : m
        );
        monthsRef.current = nextMonths;
        setMonths(nextMonths);

        await runTrackedWrite(
          () => saveMonthSlotRemote(targetCalendarId, nextSlot),
          'Could not sync photo to cloud'
        );
        if (previousStoragePath && previousStoragePath !== storagePath) {
          void deleteCalendarPhoto(previousStoragePath);
        }
        showToast(
          `Updated ${new Date(2025, monthIndex, 1).toLocaleString('en', { month: 'long' })}`
        );
      } catch (err) {
        console.error('Photo upload failed:', err);
        showToast('Could not upload that photo');
      } finally {
        setUploadingMonths((prev) => {
          const next = { ...prev };
          delete next[monthIndex];
          return next;
        });
        setIsProcessingImages(false);
      }
    },
    [runTrackedWrite, showToast]
  );

  const handleUploadMultiple = useCallback(
    async (files: File[]) => {
      setIsProcessingImages(true);
      const targetCalendarId = calendarIdRef.current;
      let targetIndices: number[] = [];
      try {
        await calendarInitPromiseRef.current;
        const limited = files.slice(0, 12);

        const currentMonths = monthsRef.current;
        const emptyIndices = currentMonths
          .filter((m) => !getMonthImageSrc(m))
          .map((m) => m.monthIndex);

        const targets =
          emptyIndices.length >= limited.length
            ? emptyIndices.slice(0, limited.length)
            : Array.from({ length: limited.length }, (_, i) => i);
        targetIndices = targets;

        setUploadingMonths((prev) => {
          const next = { ...prev };
          for (const mIdx of targets) next[mIdx] = 0;
          return next;
        });

        // Pre-allocate distinct Storage slot IDs (0..11) for each target month
        const allocatedPaths: Array<string | null | undefined> = currentMonths.map(
          (m) => m.storagePath
        );
        const targetSlotIds = targets.map((mIdx) => {
          const slotId = pickStorageSlotId(
            mIdx,
            currentMonths[mIdx]?.storagePath,
            allocatedPaths
          );
          allocatedPaths[mIdx] = `calendars/${targetCalendarId}/photos/${slotId}`;
          return slotId;
        });

        const uploaded = await Promise.all(
          limited.map(async (f, i) => {
            const mIdx = targets[i];
            return {
              name: f.name,
              ...(await uploadCalendarPhoto(
                targetCalendarId,
                targetSlotIds[i],
                f,
                (percent) => {
                  setUploadingMonths((prev) =>
                    prev[mIdx] === percent ? prev : { ...prev, [mIdx]: percent }
                  );
                }
              )),
            };
          })
        );

        const nextMonths = [...monthsRef.current];
        const changedSlots: MonthSlot[] = [];
        const replacedStoragePaths: string[] = [];
        targets.forEach((mIdx, i) => {
          const prevPath = nextMonths[mIdx].storagePath;
          if (prevPath && prevPath !== uploaded[i].storagePath) {
            replacedStoragePaths.push(prevPath);
          }
          const updated: MonthSlot = {
            ...nextMonths[mIdx],
            imageDataUrl: null,
            imageUrl: uploaded[i].imageUrl,
            storagePath: uploaded[i].storagePath,
            fileName: uploaded[i].name,
          };
          nextMonths[mIdx] = updated;
          changedSlots.push(updated);
        });

        monthsRef.current = nextMonths;
        setMonths(nextMonths);

        await runTrackedWrite(
          () => saveMonthSlotsBatchRemote(targetCalendarId, changedSlots),
          'Could not sync photos to cloud'
        );
        for (const oldPath of replacedStoragePaths) {
          void deleteCalendarPhoto(oldPath);
        }

        showToast(
          `Added ${uploaded.length} photo${uploaded.length > 1 ? 's' : ''}`
        );
      } catch (err) {
        console.error('Bulk photo upload failed:', err);
        showToast('Some images could not be uploaded');
      } finally {
        setUploadingMonths((prev) => {
          const next = { ...prev };
          for (const mIdx of targetIndices) delete next[mIdx];
          return next;
        });
        setIsProcessingImages(false);
      }
    },
    [runTrackedWrite, showToast]
  );

  const handleRemoveImage = useCallback(
    (monthIndex: number) => {
      const targetCalendarId = calendarIdRef.current;
      const currentSlot = monthsRef.current[monthIndex];
      if (!currentSlot) return;
      const previousStoragePath = currentSlot.storagePath;

      const nextSlot: MonthSlot = {
        ...currentSlot,
        imageDataUrl: null,
        imageUrl: null,
        storagePath: null,
        fileName: undefined,
      };
      const nextMonths = monthsRef.current.map((m) =>
        m.monthIndex === monthIndex ? nextSlot : m
      );
      monthsRef.current = nextMonths;
      setMonths(nextMonths);

      void runTrackedWrite(
        () => saveMonthSlotRemote(targetCalendarId, nextSlot),
        'Could not remove photo'
      );
      if (previousStoragePath) {
        void deleteCalendarPhoto(previousStoragePath);
      }
    },
    [runTrackedWrite]
  );

  const handleSwapMonths = useCallback(
    (fromIndex: number, toIndex: number) => {
      const targetCalendarId = calendarIdRef.current;
      const next = [...monthsRef.current];
      const a = next[fromIndex];
      const b = next[toIndex];
      if (!a || !b) return;

      const swappedFrom: MonthSlot = { ...b, monthIndex: fromIndex };
      const swappedTo: MonthSlot = { ...a, monthIndex: toIndex };
      next[fromIndex] = swappedFrom;
      next[toIndex] = swappedTo;

      monthsRef.current = next;
      setMonths(next);

      void runTrackedWrite(
        () => saveMonthSlotsBatchRemote(targetCalendarId, [swappedFrom, swappedTo]),
        'Could not swap months'
      );
    },
    [runTrackedWrite]
  );

  const handleLoadSamples = useCallback(() => {
    setIsProcessingImages(true);
    const targetCalendarId = calendarIdRef.current;
    const previousStoragePaths = monthsRef.current
      .map((m) => m.storagePath)
      .filter((p): p is string => Boolean(p));
    window.setTimeout(() => {
      void (async () => {
        try {
          const generated: MonthSlot[] = await Promise.all(
            Array.from({ length: 12 }, async (_, idx) => {
              const sample = generateBotanicalSampleImage(idx);
              const safeUrl = await ensureFirestoreSafeDataUrl(sample.dataUrl);
              return {
                monthIndex: idx,
                imageDataUrl: safeUrl,
                imageUrl: null,
                storagePath: null,
                fileName: `sample-${idx + 1}.jpg`,
                fit: 'cover' as const,
                focalPoint: 'center' as const,
                caption: sample.caption,
              };
            })
          );
          monthsRef.current = generated;
          setMonths(generated);
          await runTrackedWrite(
            () => saveMonthSlotsBatchRemote(targetCalendarId, generated),
            'Could not sync sample photos'
          );
          for (const oldPath of previousStoragePaths) {
            void deleteCalendarPhoto(oldPath);
          }
          showToast('Loaded 12 sample photos');
        } finally {
          setIsProcessingImages(false);
        }
      })();
    }, 30);
  }, [runTrackedWrite, showToast]);

  const handleClearAllImages = useCallback(() => {
    const targetCalendarId = calendarIdRef.current;
    const previousStoragePaths = monthsRef.current
      .map((m) => m.storagePath)
      .filter((p): p is string => Boolean(p));
    const empty = createEmptyMonths();
    monthsRef.current = empty;
    setMonths(empty);
    void runTrackedWrite(
      () => saveMonthSlotsBatchRemote(targetCalendarId, empty),
      'Could not clear photos'
    );
    for (const oldPath of previousStoragePaths) {
      void deleteCalendarPhoto(oldPath);
    }
    showToast('Cleared all photos');
  }, [runTrackedWrite, showToast]);

  const handleAddPersonalDate = useCallback(
    (date: Omit<PersonalDate, 'id'>) => {
      const targetCalendarId = calendarIdRef.current;
      const id =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const entry: PersonalDate = { ...date, id };
      setPersonalDates((prev) =>
        [...prev, entry].sort(
          (a, b) => a.month - b.month || a.day - b.day || a.title.localeCompare(b.title)
        )
      );
      void runTrackedWrite(
        () => addPersonalDateRemote(targetCalendarId, entry),
        'Could not save personal date'
      );
      showToast(`Added "${date.title}"`);
    },
    [runTrackedWrite, showToast]
  );

  const handleUpdatePersonalDate = useCallback(
    (id: string, patch: Partial<Omit<PersonalDate, 'id'>>) => {
      const targetCalendarId = calendarIdRef.current;
      const existing = personalDatesRef.current.find((d) => d.id === id);
      if (!existing) return;
      const updated: PersonalDate = { ...existing, ...patch, id };
      setPersonalDates((prev) =>
        prev
          .map((d) => (d.id === id ? updated : d))
          .sort(
            (a, b) => a.month - b.month || a.day - b.day || a.title.localeCompare(b.title)
          )
      );
      void runTrackedWrite(
        () => updatePersonalDateRemote(targetCalendarId, updated),
        'Could not update personal date'
      );
    },
    [runTrackedWrite]
  );

  const handleRemovePersonalDate = useCallback(
    (id: string) => {
      const targetCalendarId = calendarIdRef.current;
      setPersonalDates((prev) => prev.filter((d) => d.id !== id));
      void runTrackedWrite(
        () => removePersonalDateRemote(targetCalendarId, id),
        'Could not remove personal date'
      );
    },
    [runTrackedWrite]
  );

  const handleResetAll = useCallback(() => {
    const targetCalendarId = calendarIdRef.current;
    const freshSettings = createDefaultSharedSettings();
    const emptyMonths = createEmptyMonths();
    const existingIds = personalDatesRef.current.map((d) => d.id);
    const previousStoragePaths = monthsRef.current
      .map((m) => m.storagePath)
      .filter((p): p is string => Boolean(p));

    // Cancel any queued debounced edits
    if (settingsTimerRef.current !== null) {
      window.clearTimeout(settingsTimerRef.current);
      settingsTimerRef.current = null;
      pendingSettingsPayloadRef.current = null;
    }
    for (const timer of monthTimersRef.current.values()) {
      window.clearTimeout(timer);
    }
    monthTimersRef.current.clear();
    pendingMonthPayloadsRef.current.clear();

    sharedSettingsRef.current = freshSettings;
    monthsRef.current = emptyMonths;
    personalDatesRef.current = [];
    setSharedSettings(freshSettings);
    setMonths(emptyMonths);
    setPersonalDates([]);
    setSelectedMonth(0);

    void runTrackedWrite(
      () => resetCalendarRemote(targetCalendarId, freshSettings, existingIds),
      'Could not reset calendar'
    );
    for (const oldPath of previousStoragePaths) {
      void deleteCalendarPhoto(oldPath);
    }
    showToast('Calendar reset');
  }, [runTrackedWrite, showToast]);

  const handleChangeView = useCallback((nextView: StudioView) => {
    setActiveView(nextView);
    navigateToCalendar(calendarIdRef.current, nextView, false);
  }, []);

  const handleCreateNewCalendar = useCallback(() => {
    flushPendingDebouncedWrites();
    const newId = generateCalendarId();
    navigateToCalendar(newId, 'grid', false);
    setActiveView('grid');
    setCalendarId(newId);
    showToast('Created a new shareable calendar');
  }, [flushPendingDebouncedWrites, showToast]);

  const handleSwitchCalendar = useCallback(
    (targetId: string) => {
      if (targetId === calendarIdRef.current) return;
      flushPendingDebouncedWrites();
      navigateToCalendar(targetId, activeViewRef.current, false);
      setCalendarId(targetId);
    },
    [flushPendingDebouncedWrites]
  );

  const handleQuickCopyLink = useCallback(async () => {
    const url = getCalendarShareUrl(calendarIdRef.current, activeViewRef.current);
    try {
      await navigator.clipboard.writeText(url);
      showToast('Share link copied to clipboard');
    } catch {
      setIsShareOpen(true);
    }
  }, [showToast]);

  const handleExportPdf = useCallback(
    async (monthIndices?: number[]) => {
      const targetMonths = monthIndices ?? Array.from({ length: 12 }, (_, i) => i);
      setExportState({
        active: true,
        current: 0,
        total: targetMonths.length,
        monthName: 'Starting…',
      });
      try {
        const fileName = await exportCalendarPdf({
          months,
          settings,
          holidaysMap,
          personalDatesMap,
          monthIndices: targetMonths,
          onProgress: (current, total, monthName) => {
            setExportState({ active: true, current, total, monthName });
          },
        });
        showToast(`Downloaded ${fileName}`);
      } catch (err) {
        console.error(err);
        showToast('Could not generate PDF — please try again');
      } finally {
        setExportState({ active: false, current: 0, total: 12, monthName: '' });
      }
    },
    [months, settings, holidaysMap, personalDatesMap, showToast]
  );

  const countryName = getCountryName(sharedSettings.countryCode);

  const isFocusedStudioView = activeView === 'colors' || activeView === 'fonts';

  return (
    <div className="atelier-shell">
      <AtelierHeader
        activeView={activeView}
        onChangeView={handleChangeView}
        uploadedCount={uploadedCount}
        personalDateCount={personalDates.length}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        onExportPdf={() => void handleExportPdf()}
        isExporting={exportState.active}
        syncStatus={syncStatus}
        onOpenShare={() => setIsShareOpen(true)}
        onCreateNewCalendar={handleCreateNewCalendar}
      />

      <main className={`atelier-main ${isFocusedStudioView ? 'is-focused-view' : ''}`}>
        {!isFocusedStudioView && (
          <>
            {/* Intro */}
            <section className="hero-intro">
              <div className="hero-copy">
                <h2 className="hero-title type-display-lg">
                  {sharedSettings.editionTitle.trim()
                    ? sharedSettings.editionTitle.trim()
                    : `Create your ${sharedSettings.year} calendar`}
                </h2>
                <p className="hero-subtitle type-body-lg">
                  Upload twelve photos, include {countryName} holidays, and mark your own personal dates. Share this URL to collaborate live.
                </p>
              </div>
            </section>

            {/* Calendar Settings & Margin Controls */}
            <EditionSetupBar
              settings={settings}
              countries={countries}
              publicHolidayCount={publicHolidayCount}
              observanceCount={observanceCount}
              onUpdateSettings={handleUpdateSettings}
              onCountryChange={handleCountryChange}
              onOpenColorsView={() => handleChangeView('colors')}
              onOpenFontsView={() => handleChangeView('fonts')}
            />
          </>
        )}

        {/* Active View */}
        {activeView === 'grid' && (
          <MonthPhotoGrid
            months={months}
            language={sharedSettings.language}
            selectedMonth={selectedMonth}
            holidaysByMonth={holidaysByMonth}
            personalDatesByMonth={personalDatesByMonth}
            onSelectMonth={setSelectedMonth}
            onOpenPreview={(idx) => {
              setSelectedMonth(idx);
              handleChangeView('preview');
            }}
            onUploadSingle={handleUploadSingle}
            onUploadMultiple={handleUploadMultiple}
            onRemoveImage={handleRemoveImage}
            onSwapMonths={handleSwapMonths}
            onLoadSamples={handleLoadSamples}
            onClearAllImages={handleClearAllImages}
            isProcessingImages={isProcessingImages}
            uploadingMonths={uploadingMonths}
          />
        )}

        {activeView === 'preview' && (
          <SpreadWorkbench
            months={months}
            selectedMonth={selectedMonth}
            settings={settings}
            holidaysMap={holidaysMap}
            holidaysByMonth={holidaysByMonth}
            personalDates={personalDates}
            personalDatesMap={personalDatesMap}
            onSelectMonth={setSelectedMonth}
            onUpdateMonth={handleUpdateMonth}
            onUploadSingle={handleUploadSingle}
            onRemoveImage={handleRemoveImage}
            onUpdateSettings={handleUpdateSettings}
            onAddPersonalDate={handleAddPersonalDate}
            onUpdatePersonalDate={handleUpdatePersonalDate}
            onRemovePersonalDate={handleRemovePersonalDate}
            onExportSingleMonth={(idx) => void handleExportPdf([idx])}
            isExporting={exportState.active}
            uploadingProgress={uploadingMonths[selectedMonth]}
          />
        )}

        {activeView === 'colors' && (
          <ColorsWorkbench
            months={months}
            selectedMonth={selectedMonth}
            settings={settings}
            holidaysMap={holidaysMap}
            personalDatesMap={personalDatesMap}
            onSelectMonth={setSelectedMonth}
            onUpdateSettings={handleUpdateSettings}
          />
        )}

        {activeView === 'fonts' && (
          <FontsWorkbench
            months={months}
            selectedMonth={selectedMonth}
            settings={settings}
            holidaysMap={holidaysMap}
            personalDatesMap={personalDatesMap}
            onSelectMonth={setSelectedMonth}
            onUpdateSettings={handleUpdateSettings}
          />
        )}

        {activeView === 'dates' && (
          <section aria-label="Personal dates and country holidays">
            <div className="section-header">
              <div>
                <h2 className="type-headline-lg">Personal Dates &amp; {countryName} Holidays</h2>
                <p className="type-body-md">
                  Mark birthdays, anniversaries, and family moments alongside {sharedSettings.year} public holidays. Click any date to view its month.
                </p>
              </div>
            </div>
            <PersonalDatesPanel
              year={sharedSettings.year}
              language={sharedSettings.language}
              countryName={countryName}
              personalDates={personalDates}
              holidays={allHolidaysList}
              onAddPersonalDate={handleAddPersonalDate}
              onUpdatePersonalDate={handleUpdatePersonalDate}
              onRemovePersonalDate={handleRemovePersonalDate}
              onJumpToMonth={(mIdx) => {
                setSelectedMonth(mIdx);
                handleChangeView('preview');
              }}
            />
          </section>
        )}
      </main>

      {/* Minimal Footer */}
      <footer className="atelier-footer">
        <div className="atelier-footer-inner">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => void handleQuickCopyLink()}
            title="Copy collaborative calendar URL"
          >
            <Link2 size={13} />
            <span className="type-mono-sm">{getCalendarPath(calendarId, activeView)}</span>
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleResetAll}
            title="Reset calendar"
          >
            <RotateCcw size={13} />
            <span>Reset calendar</span>
          </button>
        </div>
      </footer>

      {/* Share & Collaborate Modal */}
      {isShareOpen && (
        <ShareModal
          calendarId={calendarId}
          activeView={activeView}
          recentCalendars={recentCalendars}
          onClose={() => setIsShareOpen(false)}
          onCreateNew={handleCreateNewCalendar}
          onSwitchCalendar={handleSwitchCalendar}
          onCopied={() => showToast('Share link copied to clipboard')}
        />
      )}

      {/* PDF Export Progress Modal */}
      {exportState.active && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Generating PDF">
          <div className="modal-card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h3 className="type-headline-md" style={{ margin: 0 }}>
                Creating your PDF
              </h3>
              <span className="badge badge-pine type-mono-sm">
                {exportState.current}/{exportState.total}
              </span>
            </div>
            <p className="type-body-md" style={{ margin: 0, color: 'var(--color-on-surface-variant)' }}>
              Preparing <strong>{exportState.monthName}</strong>…
            </p>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width: `${
                    exportState.total > 0
                      ? Math.round((exportState.current / exportState.total) * 100)
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toastMessage && (
        <div className="toast" role="status" aria-live="polite">
          <CheckCircle2 size={16} style={{ color: 'var(--color-inverse-primary)' }} />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};

export default App;
