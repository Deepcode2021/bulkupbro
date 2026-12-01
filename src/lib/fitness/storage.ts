import {
  getRecordIdempotencyKey,
  mergeNormalizedFitnessRecords,
  normalizeHealthConnectRecord,
} from '@/lib/fitness/normalization';
import {
  CLOUD_SESSION_STORAGE_KEY,
  type CloudUserSession,
  FITNESS_STORAGE_KEY,
  FITNESS_STORAGE_VERSION,
  type FitnessConnectionSettings,
  type FitnessPermissionStatus,
  type FitnessRecord,
  type FitnessRecordType,
  type FitnessStorageData,
  type WeightConflictResolution,
} from '@/types/fitness';

export function createInitialFitnessData(): FitnessStorageData {
  return {
    version: FITNESS_STORAGE_VERSION,
    connection: {
      connected: false,
      enabledTypes: {
        steps: true,
        active_calories: true,
        weight: true,
        exercise: true,
      },
      lastSyncAt: null,
      lastSyncStatus: 'idle',
      lastSyncMessage: null,
      showImportedData: true,
    },
    permissionStatus: {
      steps: 'UNKNOWN',
      active_calories: 'UNKNOWN',
      weight: 'UNKNOWN',
      exercise: 'UNKNOWN',
    },
    records: [],
    pendingSyncQueue: [],
    weightResolutions: {},
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizePermissionStatus(value: unknown): FitnessPermissionStatus {
  if (
    value === 'GRANTED' ||
    value === 'DENIED' ||
    value === 'UNAVAILABLE'
  ) {
    return value;
  }
  return 'UNKNOWN';
}

function sanitizeConnection(raw: unknown): FitnessConnectionSettings {
  const base = createInitialFitnessData().connection;
  if (!isPlainObject(raw)) return base;

  const rawEnabled = isPlainObject(raw.enabledTypes) ? raw.enabledTypes : {};
  const enabledTypes: Record<FitnessRecordType, boolean> = {
    steps: rawEnabled.steps !== false,
    active_calories: rawEnabled.active_calories !== false,
    weight: rawEnabled.weight !== false,
    exercise: rawEnabled.exercise !== false,
  };

  const syncStatus =
    raw.lastSyncStatus === 'success' ||
    raw.lastSyncStatus === 'partial' ||
    raw.lastSyncStatus === 'error'
      ? raw.lastSyncStatus
      : 'idle';

  return {
    connected: Boolean(raw.connected),
    enabledTypes,
    lastSyncAt:
      typeof raw.lastSyncAt === 'string' && raw.lastSyncAt
        ? raw.lastSyncAt
        : null,
    lastSyncStatus: syncStatus,
    lastSyncMessage:
      typeof raw.lastSyncMessage === 'string' && raw.lastSyncMessage
        ? raw.lastSyncMessage
        : null,
    showImportedData: raw.showImportedData !== false,
  };
}

function sanitizeRecordsArray(raw: unknown): FitnessRecord[] {
  if (!Array.isArray(raw)) return [];
  const normalized: FitnessRecord[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const rec = normalizeHealthConnectRecord(
      {
        record_type: String(item.record_type ?? ''),
        value: Number(item.value),
        unit: String(item.unit ?? ''),
        start_time: String(item.start_time ?? ''),
        end_time: String(item.end_time ?? item.start_time ?? ''),
        source_app: String(item.source_app ?? 'Health Connect'),
        source_device:
          typeof item.source_device === 'string' ? item.source_device : null,
        external_record_id: String(item.external_record_id ?? ''),
        title: typeof item.title === 'string' ? item.title : null,
      },
      typeof item.user_id === 'string' && item.user_id ? item.user_id : 'local',
      typeof item.synced_at === 'string' ? item.synced_at : undefined
    );
    if (rec) normalized.push(rec);
  }
  return mergeNormalizedFitnessRecords([], normalized);
}

function sanitizeWeightResolutions(
  raw: unknown
): Record<string, WeightConflictResolution> {
  if (!isPlainObject(raw)) return {};
  const out: Record<string, WeightConflictResolution> = {};
  for (const [date, item] of Object.entries(raw)) {
    if (!isPlainObject(item)) continue;
    if (item.choice !== 'manual' && item.choice !== 'imported') continue;
    const manualWeightKg = Number(item.manualWeightKg);
    const importedWeightKg = Number(item.importedWeightKg);
    if (!Number.isFinite(manualWeightKg) || !Number.isFinite(importedWeightKg)) {
      continue;
    }
    out[date] = {
      date,
      choice: item.choice,
      manualWeightKg,
      importedWeightKg,
      resolvedAt:
        typeof item.resolvedAt === 'string'
          ? item.resolvedAt
          : new Date().toISOString(),
    };
  }
  return out;
}

export function normalizeFitnessStorageData(raw: unknown): FitnessStorageData {
  const base = createInitialFitnessData();
  if (!isPlainObject(raw)) return base;

  const rawPerm = isPlainObject(raw.permissionStatus)
    ? raw.permissionStatus
    : {};

  return {
    version: FITNESS_STORAGE_VERSION,
    connection: sanitizeConnection(raw.connection),
    permissionStatus: {
      steps: sanitizePermissionStatus(rawPerm.steps),
      active_calories: sanitizePermissionStatus(rawPerm.active_calories),
      weight: sanitizePermissionStatus(rawPerm.weight),
      exercise: sanitizePermissionStatus(rawPerm.exercise),
    },
    records: sanitizeRecordsArray(raw.records),
    pendingSyncQueue: sanitizeRecordsArray(raw.pendingSyncQueue),
    weightResolutions: sanitizeWeightResolutions(raw.weightResolutions),
  };
}

export function loadFitnessData(): FitnessStorageData {
  if (typeof window === 'undefined') {
    return createInitialFitnessData();
  }
  try {
    const raw = window.localStorage.getItem(FITNESS_STORAGE_KEY);
    if (!raw) return createInitialFitnessData();
    return normalizeFitnessStorageData(JSON.parse(raw));
  } catch {
    return createInitialFitnessData();
  }
}

export function saveFitnessData(data: FitnessStorageData): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(FITNESS_STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearImportedFitnessRecords(
  current: FitnessStorageData
): FitnessStorageData {
  const next: FitnessStorageData = {
    ...current,
    connection: {
      ...current.connection,
      lastSyncAt: null,
      lastSyncStatus: 'idle',
      lastSyncMessage: null,
    },
    records: [],
    pendingSyncQueue: [],
    weightResolutions: {},
  };
  saveFitnessData(next);
  return next;
}

export function dequeueSyncedRecords(
  queue: FitnessRecord[],
  syncedRecords: FitnessRecord[]
): FitnessRecord[] {
  const syncedKeys = new Set(syncedRecords.map(getRecordIdempotencyKey));
  return queue.filter((item) => !syncedKeys.has(getRecordIdempotencyKey(item)));
}

export function loadCloudSession(): CloudUserSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CLOUD_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return null;
    if (
      typeof parsed.userId !== 'string' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.accessToken !== 'string' ||
      typeof parsed.refreshToken !== 'string'
    ) {
      return null;
    }
    return {
      userId: parsed.userId,
      email: parsed.email,
      accessToken: parsed.accessToken,
      refreshToken: parsed.refreshToken,
      expiresAt: Number(parsed.expiresAt) || 0,
    };
  } catch {
    return null;
  }
}

export function saveCloudSession(session: CloudUserSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(CLOUD_SESSION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(
        CLOUD_SESSION_STORAGE_KEY,
        JSON.stringify(session)
      );
    }
  } catch {
    // Ignore storage quota errors
  }
}
