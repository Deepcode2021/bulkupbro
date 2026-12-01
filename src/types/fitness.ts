export type FitnessRecordType =
  | 'steps'
  | 'active_calories'
  | 'weight'
  | 'exercise';

export type FitnessUnit = 'steps' | 'kcal' | 'kg' | 'minutes';

export type HealthConnectAvailabilityStatus =
  | 'AVAILABLE'
  | 'NOT_INSTALLED'
  | 'NOT_SUPPORTED'
  | 'UNAVAILABLE_IN_WEB';

export type FitnessPermissionStatus =
  | 'GRANTED'
  | 'DENIED'
  | 'UNAVAILABLE'
  | 'UNKNOWN';

export interface RawHealthConnectRecord {
  record_type: FitnessRecordType | string;
  value: number;
  unit: string;
  start_time: string;
  end_time: string;
  source_app: string;
  source_device: string | null;
  external_record_id: string;
  title?: string | null;
}

export interface FitnessRecord {
  user_id: string;
  record_type: FitnessRecordType;
  value: number;
  unit: FitnessUnit;
  start_time: string; // UTC ISO-8601
  end_time: string; // UTC ISO-8601
  source_app: string;
  source_device: string | null;
  external_record_id: string;
  synced_at: string; // UTC ISO-8601
  title?: string | null;
}

export interface FitnessDailySummary {
  date: string; // Local YYYY-MM-DD
  steps: number | null;
  stepsSource: string | null;
  activeCaloriesKcal: number | null;
  activeCaloriesSource: string | null;
  latestWeightKg: number | null;
  latestWeightTime: string | null;
  latestWeightSource: string | null;
  exerciseMinutes: number;
  exerciseCount: number;
  exerciseSources: string[];
}

export interface FitnessConnectionSettings {
  connected: boolean;
  enabledTypes: Record<FitnessRecordType, boolean>;
  lastSyncAt: string | null;
  lastSyncStatus: 'idle' | 'success' | 'partial' | 'error';
  lastSyncMessage: string | null;
  showImportedData: boolean;
}

export interface WeightConflictResolution {
  date: string;
  choice: 'manual' | 'imported';
  manualWeightKg: number;
  importedWeightKg: number;
  resolvedAt: string;
}

export interface FitnessStorageData {
  version: number;
  connection: FitnessConnectionSettings;
  permissionStatus: Record<FitnessRecordType, FitnessPermissionStatus>;
  records: FitnessRecord[];
  pendingSyncQueue: FitnessRecord[];
  weightResolutions: Record<string, WeightConflictResolution>;
}

export interface CloudUserSession {
  userId: string;
  email: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // epoch seconds
}

export const FITNESS_STORAGE_KEY = 'bulklog_fitness_v1';
export const CLOUD_SESSION_STORAGE_KEY = 'bulklog_cloud_session_v1';
export const FITNESS_STORAGE_VERSION = 1;

export const FITNESS_TYPE_META: Array<{
  key: FitnessRecordType;
  label: string;
  description: string;
}> = [
  {
    key: 'steps',
    label: 'Steps',
    description: 'Daily step totals aggregated across Samsung Health & Google Fit',
  },
  {
    key: 'active_calories',
    label: 'Active Calories',
    description: 'Activity energy burned (kept separate from meal targets)',
  },
  {
    key: 'weight',
    label: 'Body Weight',
    description: 'Scale weigh-ins imported without overwriting manual entries',
  },
  {
    key: 'exercise',
    label: 'Exercise Sessions',
    description: 'Workout sessions and duration context',
  },
];
