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
import { useBulkLog } from '@/context/BulkLogContext';
import { isCloudSyncConfigured } from '@/lib/fitness/cloudConfig';
import {
  fetchCloudFitnessRecords,
  uploadFitnessRecordsToCloud,
} from '@/lib/fitness/cloudSync';
import {
  buildFitnessDailySummaries,
  mergeNormalizedFitnessRecords,
  normalizeHealthConnectRecord,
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
import {
  type AvailabilityResponse,
  checkHealthConnectAvailability,
  getHealthConnectPermissionStatus,
  isAndroidNativeRuntime,
  openHealthConnectSettings,
  readHealthConnectData,
  requestHealthConnectPermissions,
} from '@/lib/healthConnect/bridge';
import type {
  CloudUserSession,
  FitnessDailySummary,
  FitnessRecord,
  FitnessRecordType,
  FitnessStorageData,
} from '@/types/fitness';

interface FitnessContextValue {
  isHydrated: boolean;
  isAndroidNative: boolean;
  isCloudConfigured: boolean;
  availability: AvailabilityResponse;
  fitnessData: FitnessStorageData;
  summariesByDate: Record<string, FitnessDailySummary>;
  cloudSession: CloudUserSession | null;
  isSyncing: boolean;
  refreshStatus: () => Promise<void>;
  openSettingsOrInstall: () => Promise<void>;
  connectHealthConnect: () => Promise<void>;
  disconnectHealthConnect: () => void;
  syncNow: () => Promise<void>;
  retryCloudSync: () => Promise<void>;
  pullCloudRecords: () => Promise<void>;
  toggleEnabledType: (type: FitnessRecordType) => void;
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
const DEFAULT_WEB_AVAILABILITY: AvailabilityResponse = {
  status: 'UNAVAILABLE_IN_WEB',
  sdkStatusCode: -1,
  providerPackageName: 'com.google.android.apps.healthdata',
};

const asyncNoop = async () => {};
const syncNoop = () => {};

const SERVER_VALUE: FitnessContextValue = {
  isHydrated: false,
  isAndroidNative: false,
  isCloudConfigured: false,
  availability: DEFAULT_WEB_AVAILABILITY,
  fitnessData: SERVER_FITNESS_DATA,
  summariesByDate: {},
  cloudSession: null,
  isSyncing: false,
  refreshStatus: asyncNoop,
  openSettingsOrInstall: asyncNoop,
  connectHealthConnect: asyncNoop,
  disconnectHealthConnect: syncNoop,
  syncNow: asyncNoop,
  retryCloudSync: asyncNoop,
  pullCloudRecords: asyncNoop,
  toggleEnabledType: syncNoop,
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
  const [availability, setAvailability] = useState<AvailabilityResponse>(
    DEFAULT_WEB_AVAILABILITY
  );
  const [isSyncing, setIsSyncing] = useState(false);

  const isAndroidNative = isAndroidNativeRuntime();
  const isCloudConfigured = isCloudSyncConfigured();
  const fitnessDataRef = useRef(fitnessData);
  useEffect(() => {
    fitnessDataRef.current = fitnessData;
  }, [fitnessData]);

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

  const getEnabledTypes = useCallback(
    (source: FitnessStorageData): FitnessRecordType[] =>
      (Object.keys(source.connection.enabledTypes) as FitnessRecordType[]).filter(
        (key) => source.connection.enabledTypes[key]
      ),
    []
  );

  const refreshStatus = useCallback(async () => {
    const avail = await checkHealthConnectAvailability();
    setAvailability(avail);

    if (avail.status !== 'AVAILABLE') {
      return;
    }

    const enabled = getEnabledTypes(fitnessDataRef.current);
    if (enabled.length === 0) return;

    try {
      const perm = await getHealthConnectPermissionStatus(enabled);
      commitFitnessData((prev) => ({
        ...prev,
        permissionStatus: {
          ...prev.permissionStatus,
          ...perm.statusByType,
        },
        connection: {
          ...prev.connection,
          connected:
            prev.connection.connected &&
            Object.values(perm.statusByType).some((s) => s === 'GRANTED'),
        },
      }));
    } catch {
      // Keep prior state if permission check fails transiently
    }
  }, [commitFitnessData, getEnabledTypes]);

  // Refresh Health Connect status on mount and when returning from Android settings
  useEffect(() => {
    let active = true;

    const syncStatus = () => {
      void checkHealthConnectAvailability().then(async (avail) => {
        if (!active) return;
        setAvailability(avail);
        if (avail.status !== 'AVAILABLE') return;

        const enabled = getEnabledTypes(fitnessDataRef.current);
        if (enabled.length === 0) return;
        try {
          const perm = await getHealthConnectPermissionStatus(enabled);
          if (!active) return;
          commitFitnessData((prev) => ({
            ...prev,
            permissionStatus: {
              ...prev.permissionStatus,
              ...perm.statusByType,
            },
            connection: {
              ...prev.connection,
              connected:
                prev.connection.connected &&
                Object.values(perm.statusByType).some((s) => s === 'GRANTED'),
            },
          }));
        } catch {
          // Keep prior state if permission check fails transiently
        }
      });
    };

    syncStatus();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncStatus();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [commitFitnessData, getEnabledTypes]);

  const openSettingsOrInstall = useCallback(async () => {
    try {
      await openHealthConnectSettings();
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Could not open Health Connect settings.',
        'error'
      );
    }
  }, [showToast]);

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

  const performReadAndMerge = useCallback(
    async (sourceSnapshot: FitnessStorageData) => {
      const enabledTypes = getEnabledTypes(sourceSnapshot);
      if (enabledTypes.length === 0) {
        showToast('Enable at least one fitness data type before syncing.', 'info');
        return;
      }

      setIsSyncing(true);
      try {
        const end = new Date();
        const start = new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
        const rawResponse = await readHealthConnectData({
          types: enabledTypes,
          startTimeIso: start.toISOString(),
          endTimeIso: end.toISOString(),
        });

        const userId = cloudSession?.userId ?? 'local';
        const syncedAt = rawResponse.syncedAt || new Date().toISOString();
        const normalizedIncoming = rawResponse.records
          .map((item) => normalizeHealthConnectRecord(item, userId, syncedAt))
          .filter((item): item is FitnessRecord => item !== null);

        const updatedQueue = mergeNormalizedFitnessRecords(
          sourceSnapshot.pendingSyncQueue,
          normalizedIncoming
        );

        const nextPerm = { ...sourceSnapshot.permissionStatus };
        for (const revoked of rawResponse.revokedTypes) {
          nextPerm[revoked] = 'DENIED';
        }

        const anyGranted = Object.values(nextPerm).some((s) => s === 'GRANTED');
        const hasWarnings =
          rawResponse.warnings.length > 0 || rawResponse.revokedTypes.length > 0;

        commitFitnessData((prev) => ({
          ...prev,
          permissionStatus: nextPerm,
          records: mergeNormalizedFitnessRecords(prev.records, normalizedIncoming),
          pendingSyncQueue: isCloudConfigured ? updatedQueue : prev.pendingSyncQueue,
          connection: {
            ...prev.connection,
            connected: anyGranted,
            lastSyncAt: syncedAt,
            lastSyncStatus: hasWarnings ? 'partial' : 'success',
            lastSyncMessage:
              rawResponse.revokedTypes.length > 0
                ? `Missing permission for: ${rawResponse.revokedTypes.join(', ')}`
                : rawResponse.warnings[0] ??
                  `Synced ${normalizedIncoming.length} Health Connect ${
                    normalizedIncoming.length === 1 ? 'record' : 'records'
                  }.`,
          },
        }));

        if (isCloudConfigured && cloudSession && updatedQueue.length > 0) {
          const cloudRes = await flushCloudQueue(updatedQueue, cloudSession);
          if (cloudRes.errorMessage) {
            showToast(
              `Saved locally. Cloud sync queued (${cloudRes.errorMessage})`,
              'info'
            );
            return;
          }
        }

        showToast(
          normalizedIncoming.length > 0
            ? `Synced ${normalizedIncoming.length} fitness ${
                normalizedIncoming.length === 1 ? 'record' : 'records'
              }`
            : 'Health Connect sync complete (no new records found)'
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Health Connect sync failed.';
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
    },
    [
      cloudSession,
      commitFitnessData,
      flushCloudQueue,
      getEnabledTypes,
      isCloudConfigured,
      showToast,
    ]
  );

  const connectHealthConnect = useCallback(async () => {
    const avail = await checkHealthConnectAvailability();
    setAvailability(avail);

    if (avail.status !== 'AVAILABLE') {
      showToast(
        avail.status === 'UNAVAILABLE_IN_WEB'
          ? 'Health Connect requires the BulkLog Android app.'
          : 'Health Connect is not installed or needs an update on this device.',
        'info'
      );
      return;
    }

    const enabledTypes = getEnabledTypes(fitnessData);
    if (enabledTypes.length === 0) {
      showToast('Select at least one fitness data type to connect.', 'info');
      return;
    }

    try {
      const permResult = await requestHealthConnectPermissions(enabledTypes);
      const anyGranted = Object.values(permResult.statusByType).some(
        (s) => s === 'GRANTED'
      );

      const updatedState: FitnessStorageData = {
        ...fitnessData,
        permissionStatus: {
          ...fitnessData.permissionStatus,
          ...permResult.statusByType,
        },
        connection: {
          ...fitnessData.connection,
          connected: anyGranted,
          lastSyncStatus: anyGranted ? fitnessData.connection.lastSyncStatus : 'error',
          lastSyncMessage: anyGranted
            ? fitnessData.connection.lastSyncMessage
            : 'No Health Connect permissions were granted.',
        },
      };

      saveFitnessData(updatedState);
      setFitnessData(updatedState);

      if (!anyGranted) {
        showToast('Permissions denied. No fitness data was imported.', 'info');
        return;
      }

      await performReadAndMerge(updatedState);
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Failed to request Health Connect permissions.',
        'error'
      );
    }
  }, [fitnessData, getEnabledTypes, performReadAndMerge, showToast]);

  const syncNow = useCallback(async () => {
    if (!isAndroidNative) {
      if (isCloudConfigured && cloudSession) {
        setIsSyncing(true);
        try {
          const { records, session } = await fetchCloudFitnessRecords(cloudSession);
          if (session.accessToken !== cloudSession.accessToken) {
            saveCloudSession(session);
            setCloudSession(session);
          }
          commitFitnessData((prev) => ({
            ...prev,
            records: mergeNormalizedFitnessRecords(prev.records, records),
            connection: {
              ...prev.connection,
              lastSyncAt: new Date().toISOString(),
              lastSyncStatus: 'success',
              lastSyncMessage: `Loaded ${records.length} cloud-synced records.`,
            },
          }));
          showToast(`Synced ${records.length} cloud records`);
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : 'Cloud sync failed.',
            'error'
          );
        } finally {
          setIsSyncing(false);
        }
        return;
      }
      showToast(
        'Direct Health Connect sync runs inside the BulkLog Android app.',
        'info'
      );
      return;
    }

    await performReadAndMerge(fitnessData);
  }, [
    cloudSession,
    commitFitnessData,
    fitnessData,
    isAndroidNative,
    isCloudConfigured,
    performReadAndMerge,
    showToast,
  ]);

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
      showToast('No local fitness records waiting to sync.', 'info');
      return;
    }
    setIsSyncing(true);
    try {
      const res = await flushCloudQueue(queue, cloudSession);
      if (res.errorMessage) {
        showToast(res.errorMessage, 'error');
      } else {
        showToast(`Synchronized ${queue.length} records to cloud`);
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

  const pullCloudRecords = useCallback(async () => {
    if (!isCloudConfigured || !cloudSession) return;
    setIsSyncing(true);
    try {
      const { records, session } = await fetchCloudFitnessRecords(cloudSession);
      if (session.accessToken !== cloudSession.accessToken) {
        saveCloudSession(session);
        setCloudSession(session);
      }
      commitFitnessData((prev) => ({
        ...prev,
        records: mergeNormalizedFitnessRecords(prev.records, records),
        connection: {
          ...prev.connection,
          lastSyncAt: new Date().toISOString(),
          lastSyncStatus: 'success',
          lastSyncMessage: `Retrieved ${records.length} records from cloud.`,
        },
      }));
      showToast(`Retrieved ${records.length} fitness records from cloud`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not fetch cloud records.',
        'error'
      );
    } finally {
      setIsSyncing(false);
    }
  }, [cloudSession, commitFitnessData, isCloudConfigured, showToast]);

  const disconnectHealthConnect = useCallback(() => {
    commitFitnessData((prev) => ({
      ...prev,
      connection: {
        ...prev.connection,
        connected: false,
        lastSyncMessage: 'Disconnected from Health Connect.',
      },
    }));
    showToast('Health Connect disconnected', 'info');
  }, [commitFitnessData, showToast]);

  const toggleEnabledType = useCallback(
    (type: FitnessRecordType) => {
      commitFitnessData((prev) => ({
        ...prev,
        connection: {
          ...prev.connection,
          enabledTypes: {
            ...prev.connection.enabledTypes,
            [type]: !prev.connection.enabledTypes[type],
          },
        },
      }));
    },
    [commitFitnessData]
  );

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
    showToast('Imported fitness data cleared', 'info');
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

  const value = useMemo<FitnessContextValue>(
    () => ({
      isHydrated: true,
      isAndroidNative,
      isCloudConfigured,
      availability,
      fitnessData,
      summariesByDate,
      cloudSession,
      isSyncing,
      refreshStatus,
      openSettingsOrInstall,
      connectHealthConnect,
      disconnectHealthConnect,
      syncNow,
      retryCloudSync,
      pullCloudRecords,
      toggleEnabledType,
      toggleShowImportedData,
      clearImportedData,
      recordWeightResolution,
      signInCloud,
      signUpCloud,
      signOutCloud,
    }),
    [
      isAndroidNative,
      isCloudConfigured,
      availability,
      fitnessData,
      summariesByDate,
      cloudSession,
      isSyncing,
      refreshStatus,
      openSettingsOrInstall,
      connectHealthConnect,
      disconnectHealthConnect,
      syncNow,
      retryCloudSync,
      pullCloudRecords,
      toggleEnabledType,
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
