'use client';

import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { getLocalTimeLabel, getTodayKey } from '@/lib/dates';
import {
  clearStoredBulkLogData,
  createEmptyDailyRecord,
  isRecordEmpty,
  loadBulkLogData,
  normalizeBulkLogData,
  saveBulkLogData,
} from '@/lib/storage';
import {
  type BulkLogData,
  CURRENT_STORAGE_VERSION,
  DEFAULT_GAIN_RATE_PCT,
  DEFAULT_MEAL_CALORIE_SPLIT,
  type MealCategory,
  type ShakeStatus,
  STORAGE_KEY,
  type TrainingStatus,
  type UserProfile,
} from '@/types/bulklog';

export interface ToastItem {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'error';
}

interface BulkLogContextValue {
  isHydrated: boolean;
  data: BulkLogData;
  todayKey: string;
  toasts: ToastItem[];
  showToast: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: number) => void;
  setMealCalories: (
    dateKey: string,
    meal: MealCategory,
    calories: number | null
  ) => void;
  setWeightEntry: (dateKey: string, weightKg: number | null) => void;
  setShakeStatus: (dateKey: string, status: ShakeStatus) => void;
  setTrainingStatus: (dateKey: string, status: TrainingStatus) => void;
  deleteDayRecord: (dateKey: string) => void;
  updateProfile: (updates: Partial<UserProfile>) => void;
  completeOnboarding: (updates: Partial<UserProfile>) => void;
  importData: (nextData: BulkLogData) => void;
  resetAllData: () => void;
}

const BulkLogContext = createContext<BulkLogContextValue | null>(null);

const emptySubscribe = () => () => {};
const getClientReady = () => true;
const getServerReady = () => false;

const STATIC_SERVER_DATA: BulkLogData = {
  version: CURRENT_STORAGE_VERSION,
  profile: {
    heightCm: null,
    heightUnit: 'cm',
    weightUnit: 'kg',
    startingWeightKg: null,
    targetWeightKg: null,
    dailyCalorieTarget: null,
    mealCalorieSplit: { ...DEFAULT_MEAL_CALORIE_SPLIT },
    preferredGainRatePct: DEFAULT_GAIN_RATE_PCT,
    onboardingCompleted: true,
    createdAt: '',
    updatedAt: '',
  },
  records: {},
};

const noop = () => {};

const SERVER_CONTEXT_VALUE: BulkLogContextValue = {
  isHydrated: false,
  data: STATIC_SERVER_DATA,
  todayKey: '',
  toasts: [],
  showToast: noop,
  dismissToast: noop,
  setMealCalories: noop,
  setWeightEntry: noop,
  setShakeStatus: noop,
  setTrainingStatus: noop,
  deleteDayRecord: noop,
  updateProfile: noop,
  completeOnboarding: noop,
  importData: noop,
  resetAllData: noop,
};

export function BulkLogProvider({ children }: { children: React.ReactNode }) {
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    getClientReady,
    getServerReady
  );

  if (!isHydrated) {
    return (
      <BulkLogContext.Provider value={SERVER_CONTEXT_VALUE}>
        {children}
      </BulkLogContext.Provider>
    );
  }

  return <BulkLogClientProvider>{children}</BulkLogClientProvider>;
}

function BulkLogClientProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<BulkLogData>(() => loadBulkLogData());
  const [todayKey, setTodayKey] = useState<string>(() => getTodayKey());
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(1);

  // Keep todayKey fresh if user leaves app open past local midnight
  useEffect(() => {
    const syncDate = () => {
      const current = getTodayKey();
      setTodayKey((prev) => (prev === current ? prev : current));
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncDate();
      }
    };

    const interval = window.setInterval(syncDate, 60_000);
    window.addEventListener('focus', syncDate);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', syncDate);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Sync changes made in other tabs
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      if (event.newValue === null) {
        setData(loadBulkLogData());
        return;
      }
      try {
        const parsed: unknown = JSON.parse(event.newValue);
        setData(normalizeBulkLogData(parsed));
      } catch {
        // Ignore malformed cross-tab payloads
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, tone: ToastItem['tone'] = 'success') => {
      const id = toastIdRef.current++;
      setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 2800);
    },
    []
  );

  const commitData = useCallback(
    (updater: (prev: BulkLogData) => BulkLogData) => {
      setData((prev) => {
        const next = updater(prev);
        saveBulkLogData(next);
        return next;
      });
    },
    []
  );

  const setMealCalories = useCallback(
    (dateKey: string, meal: MealCategory, calories: number | null) => {
      commitData((prev) => {
        const existing =
          prev.records[dateKey] ?? createEmptyDailyRecord(dateKey);
        const updatedRecord = {
          ...existing,
          meals: {
            ...existing.meals,
            [meal]: calories !== null ? Math.round(calories) : null,
          },
          updatedAt: new Date().toISOString(),
        };

        const nextRecords = { ...prev.records };
        if (isRecordEmpty(updatedRecord)) {
          delete nextRecords[dateKey];
        } else {
          nextRecords[dateKey] = updatedRecord;
        }

        return {
          ...prev,
          records: nextRecords,
        };
      });
    },
    [commitData]
  );

  const setWeightEntry = useCallback(
    (dateKey: string, weightKg: number | null) => {
      commitData((prev) => {
        const existing =
          prev.records[dateKey] ?? createEmptyDailyRecord(dateKey);
        const updatedRecord = {
          ...existing,
          weightKg,
          weightLoggedAt: weightKg !== null ? getLocalTimeLabel() : null,
          updatedAt: new Date().toISOString(),
        };

        const nextRecords = { ...prev.records };
        if (isRecordEmpty(updatedRecord)) {
          delete nextRecords[dateKey];
        } else {
          nextRecords[dateKey] = updatedRecord;
        }

        return {
          ...prev,
          records: nextRecords,
        };
      });
    },
    [commitData]
  );

  const setShakeStatus = useCallback(
    (dateKey: string, status: ShakeStatus) => {
      commitData((prev) => {
        const existing =
          prev.records[dateKey] ?? createEmptyDailyRecord(dateKey);
        const updatedRecord = {
          ...existing,
          shakeStatus: status,
          updatedAt: new Date().toISOString(),
        };

        const nextRecords = { ...prev.records };
        if (isRecordEmpty(updatedRecord)) {
          delete nextRecords[dateKey];
        } else {
          nextRecords[dateKey] = updatedRecord;
        }

        return {
          ...prev,
          records: nextRecords,
        };
      });
    },
    [commitData]
  );

  const setTrainingStatus = useCallback(
    (dateKey: string, status: TrainingStatus) => {
      commitData((prev) => {
        const existing =
          prev.records[dateKey] ?? createEmptyDailyRecord(dateKey);
        const updatedRecord = {
          ...existing,
          trainingStatus: status,
          updatedAt: new Date().toISOString(),
        };

        const nextRecords = { ...prev.records };
        if (isRecordEmpty(updatedRecord)) {
          delete nextRecords[dateKey];
        } else {
          nextRecords[dateKey] = updatedRecord;
        }

        return {
          ...prev,
          records: nextRecords,
        };
      });
    },
    [commitData]
  );

  const deleteDayRecord = useCallback(
    (dateKey: string) => {
      commitData((prev) => {
        const nextRecords = { ...prev.records };
        delete nextRecords[dateKey];
        return {
          ...prev,
          records: nextRecords,
        };
      });
    },
    [commitData]
  );

  const updateProfile = useCallback(
    (updates: Partial<UserProfile>) => {
      commitData((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          ...updates,
          updatedAt: new Date().toISOString(),
        },
      }));
    },
    [commitData]
  );

  const completeOnboarding = useCallback(
    (updates: Partial<UserProfile>) => {
      commitData((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          ...updates,
          onboardingCompleted: true,
          updatedAt: new Date().toISOString(),
        },
      }));
    },
    [commitData]
  );

  const importData = useCallback((nextData: BulkLogData) => {
    saveBulkLogData(nextData);
    setData(nextData);
  }, []);

  const resetAllData = useCallback(() => {
    const fresh = clearStoredBulkLogData();
    setData(fresh);
  }, []);

  const value = useMemo<BulkLogContextValue>(
    () => ({
      isHydrated: true,
      data,
      todayKey,
      toasts,
      showToast,
      dismissToast,
      setMealCalories,
      setWeightEntry,
      setShakeStatus,
      setTrainingStatus,
      deleteDayRecord,
      updateProfile,
      completeOnboarding,
      importData,
      resetAllData,
    }),
    [
      data,
      todayKey,
      toasts,
      showToast,
      dismissToast,
      setMealCalories,
      setWeightEntry,
      setShakeStatus,
      setTrainingStatus,
      deleteDayRecord,
      updateProfile,
      completeOnboarding,
      importData,
      resetAllData,
    ]
  );

  return (
    <BulkLogContext.Provider value={value}>{children}</BulkLogContext.Provider>
  );
}

export function useBulkLog(): BulkLogContextValue {
  const ctx = use(BulkLogContext);
  if (!ctx) {
    throw new Error('useBulkLog must be used within BulkLogProvider');
  }
  return ctx;
}
