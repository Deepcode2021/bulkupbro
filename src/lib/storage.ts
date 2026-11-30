import { isValidDateKey } from '@/lib/dates';
import { kgToDisplayValue } from '@/lib/units';
import {
  type BulkLogData,
  CURRENT_STORAGE_VERSION,
  DEFAULT_GAIN_RATE_PCT,
  DEFAULT_MEAL_CALORIE_SPLIT,
  type DailyMeals,
  type DailyRecord,
  type HeightUnit,
  type MealCalorieSplit,
  type ShakeStatus,
  STORAGE_KEY,
  type TrainingStatus,
  type UserProfile,
  type WeightUnit,
} from '@/types/bulklog';

export function createDefaultProfile(): UserProfile {
  const now = new Date().toISOString();
  return {
    heightCm: null,
    heightUnit: 'cm',
    weightUnit: 'kg',
    startingWeightKg: null,
    targetWeightKg: null,
    dailyCalorieTarget: null,
    mealCalorieSplit: { ...DEFAULT_MEAL_CALORIE_SPLIT },
    preferredGainRatePct: DEFAULT_GAIN_RATE_PCT,
    onboardingCompleted: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function createEmptyDailyRecord(date: string): DailyRecord {
  return {
    date,
    meals: {
      breakfast: null,
      lunch: null,
      snacks: null,
      dinner: null,
    },
    weightKg: null,
    weightLoggedAt: null,
    shakeStatus: 'unset',
    trainingStatus: 'unset',
    updatedAt: new Date().toISOString(),
  };
}

export function createInitialData(): BulkLogData {
  return {
    version: CURRENT_STORAGE_VERSION,
    profile: createDefaultProfile(),
    records: {},
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeOptionalPositiveNumber(
  value: unknown,
  min: number,
  max: number
): number | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (value < min || value > max) return null;
  return value;
}

function sanitizeOptionalCalories(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (value < 0 || value > 15000) return null;
  return Math.round(value);
}

function sanitizeOptionalTargetCalories(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (value <= 0 || value > 15000) return null;
  return Math.round(value);
}

function sanitizeMealCalorieSplit(raw: unknown): MealCalorieSplit {
  if (!isPlainObject(raw)) {
    return { ...DEFAULT_MEAL_CALORIE_SPLIT };
  }

  const keys = ['breakfast', 'lunch', 'snacks', 'dinner'] as const;
  const candidate: MealCalorieSplit = { ...DEFAULT_MEAL_CALORIE_SPLIT };
  let sum = 0;

  for (const key of keys) {
    const val = raw[key];
    if (
      typeof val !== 'number' ||
      !Number.isFinite(val) ||
      !Number.isInteger(val) ||
      val < 0 ||
      val > 100
    ) {
      return { ...DEFAULT_MEAL_CALORIE_SPLIT };
    }
    candidate[key] = val;
    sum += val;
  }

  if (sum !== 100) {
    return { ...DEFAULT_MEAL_CALORIE_SPLIT };
  }

  return candidate;
}

function sanitizeHeightUnit(value: unknown): HeightUnit {
  return value === 'ft' ? 'ft' : 'cm';
}

function sanitizeWeightUnit(value: unknown): WeightUnit {
  return value === 'lb' ? 'lb' : 'kg';
}

function sanitizeShakeStatus(value: unknown): ShakeStatus {
  if (value === 'completed' || value === 'skipped') return value;
  return 'unset';
}

function sanitizeTrainingStatus(value: unknown): TrainingStatus {
  if (value === 'trained' || value === 'rest') return value;
  return 'unset';
}

function sanitizeProfile(raw: unknown): UserProfile {
  const base = createDefaultProfile();
  if (!isPlainObject(raw)) return base;

  const gainRate = sanitizeOptionalPositiveNumber(
    raw.preferredGainRatePct,
    0.05,
    3
  );

  return {
    heightCm: sanitizeOptionalPositiveNumber(raw.heightCm, 90, 260),
    heightUnit: sanitizeHeightUnit(raw.heightUnit),
    weightUnit: sanitizeWeightUnit(raw.weightUnit),
    startingWeightKg: sanitizeOptionalPositiveNumber(
      raw.startingWeightKg,
      20,
      350
    ),
    targetWeightKg: sanitizeOptionalPositiveNumber(raw.targetWeightKg, 20, 350),
    dailyCalorieTarget: sanitizeOptionalTargetCalories(raw.dailyCalorieTarget),
    mealCalorieSplit: sanitizeMealCalorieSplit(raw.mealCalorieSplit),
    preferredGainRatePct: gainRate ?? DEFAULT_GAIN_RATE_PCT,
    onboardingCompleted: Boolean(raw.onboardingCompleted),
    createdAt:
      typeof raw.createdAt === 'string' && raw.createdAt
        ? raw.createdAt
        : base.createdAt,
    updatedAt:
      typeof raw.updatedAt === 'string' && raw.updatedAt
        ? raw.updatedAt
        : base.updatedAt,
  };
}

function sanitizeRecord(dateKey: string, raw: unknown): DailyRecord | null {
  if (!isValidDateKey(dateKey) || !isPlainObject(raw)) return null;

  const rawMeals = isPlainObject(raw.meals) ? raw.meals : {};
  const meals: DailyMeals = {
    breakfast: sanitizeOptionalCalories(rawMeals.breakfast),
    lunch: sanitizeOptionalCalories(rawMeals.lunch),
    snacks: sanitizeOptionalCalories(rawMeals.snacks),
    dinner: sanitizeOptionalCalories(rawMeals.dinner),
  };

  const weightKg = sanitizeOptionalPositiveNumber(raw.weightKg, 20, 350);
  const weightLoggedAt =
    typeof raw.weightLoggedAt === 'string' && raw.weightLoggedAt
      ? raw.weightLoggedAt
      : null;

  const shakeStatus = sanitizeShakeStatus(raw.shakeStatus);
  const trainingStatus = sanitizeTrainingStatus(raw.trainingStatus);

  return {
    date: dateKey,
    meals,
    weightKg,
    weightLoggedAt: weightKg !== null ? weightLoggedAt : null,
    shakeStatus,
    trainingStatus,
    updatedAt:
      typeof raw.updatedAt === 'string' && raw.updatedAt
        ? raw.updatedAt
        : new Date().toISOString(),
  };
}

export function isRecordEmpty(record: DailyRecord): boolean {
  return (
    record.meals.breakfast === null &&
    record.meals.lunch === null &&
    record.meals.snacks === null &&
    record.meals.dinner === null &&
    record.weightKg === null &&
    record.shakeStatus === 'unset' &&
    record.trainingStatus === 'unset'
  );
}

export function normalizeBulkLogData(raw: unknown): BulkLogData {
  if (!isPlainObject(raw)) {
    return createInitialData();
  }

  const profile = sanitizeProfile(raw.profile);
  const records: Record<string, DailyRecord> = {};

  if (isPlainObject(raw.records)) {
    for (const [key, value] of Object.entries(raw.records)) {
      const normalized = sanitizeRecord(key, value);
      if (normalized && !isRecordEmpty(normalized)) {
        records[key] = normalized;
      }
    }
  }

  return {
    version: CURRENT_STORAGE_VERSION,
    profile,
    records,
  };
}

export function loadBulkLogData(): BulkLogData {
  if (typeof window === 'undefined') {
    return createInitialData();
  }

  try {
    const serialized = window.localStorage.getItem(STORAGE_KEY);
    if (!serialized) {
      return createInitialData();
    }
    const parsed: unknown = JSON.parse(serialized);
    return normalizeBulkLogData(parsed);
  } catch {
    return createInitialData();
  }
}

export function saveBulkLogData(data: BulkLogData): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearStoredBulkLogData(): BulkLogData {
  const fresh = createInitialData();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      saveBulkLogData(fresh);
    }
  }
  return fresh;
}

export function validateImportPayload(
  rawText: string
): { ok: true; data: BulkLogData; recordCount: number } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'File is not valid JSON.' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'Invalid backup format: expected a JSON object.' };
  }

  if (!isPlainObject(parsed.profile) && !isPlainObject(parsed.records)) {
    return {
      ok: false,
      error: 'Unrecognized backup structure: missing profile and records.',
    };
  }

  if (
    parsed.version !== undefined &&
    (typeof parsed.version !== 'number' || parsed.version > CURRENT_STORAGE_VERSION + 5)
  ) {
    return { ok: false, error: 'Unsupported backup schema version.' };
  }

  const normalized = normalizeBulkLogData(parsed);
  const recordCount = Object.keys(normalized.records).length;

  return {
    ok: true,
    data: {
      ...normalized,
      profile: {
        ...normalized.profile,
        onboardingCompleted: true,
        updatedAt: new Date().toISOString(),
      },
    },
    recordCount,
  };
}

export function exportAsJSON(data: BulkLogData): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: 'BulkLog',
      ...data,
    },
    null,
    2
  );
}

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportAsCSV(data: BulkLogData): string {
  const headers = [
    'date',
    'breakfast_kcal',
    'lunch_kcal',
    'snacks_kcal',
    'dinner_kcal',
    'total_kcal',
    'weight_kg',
    'weight_lb',
    'shake_status',
    'training_status',
  ];

  const sortedDates = Object.keys(data.records).sort();
  const rows = sortedDates.map((dateKey) => {
    const rec = data.records[dateKey];
    const totalKcal =
      (rec.meals.breakfast ?? 0) +
      (rec.meals.lunch ?? 0) +
      (rec.meals.snacks ?? 0) +
      (rec.meals.dinner ?? 0);
    const hasMeals =
      rec.meals.breakfast !== null ||
      rec.meals.lunch !== null ||
      rec.meals.snacks !== null ||
      rec.meals.dinner !== null;

    return [
      escapeCsvCell(rec.date),
      escapeCsvCell(rec.meals.breakfast),
      escapeCsvCell(rec.meals.lunch),
      escapeCsvCell(rec.meals.snacks),
      escapeCsvCell(rec.meals.dinner),
      escapeCsvCell(hasMeals ? totalKcal : null),
      escapeCsvCell(rec.weightKg !== null ? rec.weightKg.toFixed(2) : null),
      escapeCsvCell(
        rec.weightKg !== null ? kgToDisplayValue(rec.weightKg, 'lb').toFixed(1) : null
      ),
      escapeCsvCell(rec.shakeStatus),
      escapeCsvCell(rec.trainingStatus),
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}
