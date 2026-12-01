'use client';

import React, {
  createContext,
  use,
  useCallback,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { useBulkLog } from '@/context/BulkLogContext';
import { isCloudSyncConfigured } from '@/lib/fitness/cloudConfig';
import {
  fetchCloudFitnessRecords,
  uploadFitnessRecordsToCloud,
} from '@/lib/fitness/cloudSync';
import {
  buildFitnessDailySummaries,
  mergeNormalizedFitnessRecords,
} from '@/lib/fitness/normalization';
import {
  clearImportedFitnessRecords,
  createInitialFitnessData,
  dequeueSyncedRecords,
  loadCloudSession,
  loadFitnessData,
  saveCloudSession,
  saveFitnessData,
} from '@/lib/fitness/storage';
import { supabaseSignIn, supabaseSignUp } from '@/lib/fitness/supabaseRest';
import type {
  CloudUserSession,
  FitnessDailySummary,
  FitnessRecord,
  FitnessStorageData,
} from '@/types/fitness';

interface FitnessContextValue {
  isHydrated: boolean;
  isCloudConfigured: boolean;
  fitnessData: FitnessStorageData;
  summariesByDate: Record<string, FitnessDailySummary>;
  detectedSources: string[];
  cloudSession: CloudUserSession | null;
  isSyncing: boolean;
  syncFromCloud: () => Promise<void>;
  retryCloudSync: () => Promise<void>;
  toggleShowImportedData: () => void;
  clearImportedData: () => void;
  recordWeightResolution: (
    dateKey: string,
    choice: 'manual' | 'imported',
    manualWeightKg: number,
    importedWeightKg: number
  ) => void;
  signInCloud: (email: string, password: string) => Promise<void>;
  signUpCloud: (
    email: string,
    password: string
  ) => Promise<{ confirmationRequired: boolean }>;
  signOutCloud: () => void;
}

const FitnessContext = createContext<FitnessContextValue | null>(null);

const emptySubscribe = () => () => {};
const getClientReady = () => true;
const getServerReady = () => false;

const SERVER_FITNESS_DATA = createInitialFitnessData();
const asyncNoop = async () => {};
const syncNoop = () => {};

const SERVER_VALUE: FitnessContextValue = {
  isHydrated: false,
  isCloudConfigured: false,
  fitnessData: SERVER_FITNESS_DATA,
  summariesByDate: {},
  detectedSources: [],
  cloudSession: null,
  isSyncing: false,
  syncFromCloud: asyncNoop,
  retryCloudSync: asyncNoop,
  toggleShowImportedData: syncNoop,
  clearImportedData: syncNoop,
  recordWeightResolution: syncNoop,
  signInCloud: asyncNoop,
  signUpCloud: async () => ({ confirmationRequired: false }),
  signOutCloud: syncNoop,
};

export function FitnessProvider({ children }: { children: React.ReactNode }) {
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    getClientReady,
    getServerReady
  );

  if (!isHydrated) {
    return (
      <FitnessContext.Provider value={SERVER_VALUE}>
        {children}
      </FitnessContext.Provider>
    );
  }

  return <FitnessClientProvider>{children}</FitnessClientProvider>;
}

function FitnessClientProvider({ children }: { children: React.ReactNode }) {
  const { showToast } = useBulkLog();
  const [fitnessData, setFitnessData] = useState<FitnessStorageData>(() =>
    loadFitnessData()
  );
  const [cloudSession, setCloudSession] = useState<CloudUserSession | null>(
    () => loadCloudSession()
  );
  const [isSyncing, setIsSyncing] = useState(false);

  const isCloudConfigured = isCloudSyncConfigured();

  const commitFitnessData = useCallback(
    (updater: (prev: FitnessStorageData) => FitnessStorageData) => {
      setFitnessData((prev) => {
        const next = updater(prev);
        saveFitnessData(next);
        return next;
      });
    },
    []
  );

  const flushCloudQueue = useCallback(
    async (
      recordsToSync: FitnessRecord[],
      activeSession: CloudUserSession | null
    ) => {
      if (!isCloudConfigured || !activeSession || recordsToSync.length === 0) {
        return { synced: false, errorMessage: null as string | null };
      }

      try {
        const result = await uploadFitnessRecordsToCloud(
          activeSession,
          recordsToSync
        );
        if (result.session.accessToken !== activeSession.accessToken) {
          saveCloudSession(result.session);
          setCloudSession(result.session);
        }
        commitFitnessData((prev) => ({
          ...prev,
          pendingSyncQueue: dequeueSyncedRecords(
            prev.pendingSyncQueue,
            result.syncedRecords
          ),
        }));
        return { synced: true, errorMessage: null };
      } catch (err) {
        return {
          synced: false,
          errorMessage:
            err instanceof Error ? err.message : 'Cloud sync failed.',
        };
      }
    },
    [commitFitnessData, isCloudConfigured]
  );

  const syncFromCloud = useCallback(async () => {
    if (!isCloudConfigured || !cloudSession) {
      showToast(
        isCloudConfigured
          ? 'Sign in to Cloud Sync first to fetch companion data.'
          : 'Cloud synchronization is not configured (local-only mode).',
        'info'
      );
      return;
    }

    setIsSyncing(true);
    try {
      const end = new Date();
      const start = new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
      const { records, session } = await fetchCloudFitnessRecords(
        cloudSession,
        start.toISOString(),
        end.toISOString()
      );
      if (session.accessToken !== cloudSession.accessToken) {
        saveCloudSession(session);
        setCloudSession(session);
      }

      const syncedAt = new Date().toISOString();
      commitFitnessData((prev) => ({
        ...prev,
        records: mergeNormalizedFitnessRecords(prev.records, records),
        connection: {
          ...prev.connection,
          lastSyncAt: syncedAt,
          lastSyncStatus: 'success',
          lastSyncMessage:
            records.length > 0
              ? `Loaded ${records.length} synced fitness ${
                  records.length === 1 ? 'record' : 'records'
                }.`
              : 'Connected to cloud — no companion uploads in the last 30 days yet.',
        },
      }));

      showToast(
        records.length > 0
          ? `Synced ${records.length} fitness ${
              records.length === 1 ? 'record' : 'records'
            }`
          : 'Connected — no companion uploads found yet'
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not fetch cloud fitness records.';
      commitFitnessData((prev) => ({
        ...prev,
        connection: {
          ...prev.connection,
          lastSyncStatus: 'error',
          lastSyncMessage: msg,
        },
      }));
      showToast(msg, 'error');
    } finally {
      setIsSyncing(false);
    }
  }, [cloudSession, commitFitnessData, isCloudConfigured, showToast]);

  const retryCloudSync = useCallback(async () => {
    if (!isCloudConfigured || !cloudSession) {
      showToast('Sign in to Cloud Sync first.', 'info');
      return;
    }
    const queue =
      fitnessData.pendingSyncQueue.length > 0
        ? fitnessData.pendingSyncQueue
        : fitnessData.records;
    if (queue.length === 0) {
      showToast('No pending fitness records to upload.', 'info');
      return;
    }
    setIsSyncing(true);
    try {
      const res = await flushCloudQueue(queue, cloudSession);
      if (res.errorMessage) {
        showToast(res.errorMessage, 'error');
      } else {
        showToast(`Uploaded ${queue.length} records to cloud`);
      }
    } finally {
      setIsSyncing(false);
    }
  }, [
    cloudSession,
    fitnessData.pendingSyncQueue,
    fitnessData.records,
    flushCloudQueue,
    isCloudConfigured,
    showToast,
  ]);

  const toggleShowImportedData = useCallback(() => {
    commitFitnessData((prev) => ({
      ...prev,
      connection: {
        ...prev.connection,
        showImportedData: !prev.connection.showImportedData,
      },
    }));
  }, [commitFitnessData]);

  const clearImportedData = useCallback(() => {
    setFitnessData((prev) => clearImportedFitnessRecords(prev));
    showToast('Imported fitness cache cleared', 'info');
  }, [showToast]);

  const recordWeightResolution = useCallback(
    (
      dateKey: string,
      choice: 'manual' | 'imported',
      manualWeightKg: number,
      importedWeightKg: number
    ) => {
      commitFitnessData((prev) => ({
        ...prev,
        weightResolutions: {
          ...prev.weightResolutions,
          [dateKey]: {
            date: dateKey,
            choice,
            manualWeightKg,
            importedWeightKg,
            resolvedAt: new Date().toISOString(),
          },
        },
      }));
    },
    [commitFitnessData]
  );

  const signInCloud = useCallback(
    async (email: string, password: string) => {
      const session = await supabaseSignIn(email, password);
      saveCloudSession(session);
      setCloudSession(session);
      showToast(`Signed in as ${session.email}`);
    },
    [showToast]
  );

  const signUpCloud = useCallback(
    async (email: string, password: string) => {
      const result = await supabaseSignUp(email, password);
      if (result.session) {
        saveCloudSession(result.session);
        setCloudSession(result.session);
        showToast(`Account created · ${result.session.email}`);
      } else {
        showToast(
          'Account created. Check your email to confirm before signing in.',
          'info'
        );
      }
      return { confirmationRequired: result.confirmationRequired };
    },
    [showToast]
  );

  const signOutCloud = useCallback(() => {
    saveCloudSession(null);
    setCloudSession(null);
    showToast('Signed out of Cloud Sync', 'info');
  }, [showToast]);

  const summariesByDate = useMemo(
    () => buildFitnessDailySummaries(fitnessData.records),
    [fitnessData.records]
  );

  const detectedSources = useMemo(() => {
    const sources = new Set<string>();
    for (const rec of fitnessData.records) {
      for (const part of rec.source_app.split(',')) {
        const trimmed = part.trim();
        if (trimmed) sources.add(trimmed);
      }
    }
    return Array.from(sources);
  }, [fitnessData.records]);

  const value = useMemo<FitnessContextValue>(
    () => ({
      isHydrated: true,
      isCloudConfigured,
      fitnessData,
      summariesByDate,
      detectedSources,
      cloudSession,
      isSyncing,
      syncFromCloud,
      retryCloudSync,
      toggleShowImportedData,
      clearImportedData,
      recordWeightResolution,
      signInCloud,
      signUpCloud,
      signOutCloud,
    }),
    [
      isCloudConfigured,
      fitnessData,
      summariesByDate,
      detectedSources,
      cloudSession,
      isSyncing,
      syncFromCloud,
      retryCloudSync,
      toggleShowImportedData,
      clearImportedData,
      recordWeightResolution,
      signInCloud,
      signUpCloud,
      signOutCloud,
    ]
  );

  return (
    <FitnessContext.Provider value={value}>{children}</FitnessContext.Provider>
  );
}

export function useFitness(): FitnessContextValue {
  const ctx = use(FitnessContext);
  if (!ctx) {
    throw new Error('useFitness must be used within FitnessProvider');
  }
  return ctx;
}
