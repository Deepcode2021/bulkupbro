import { addDays, formatLocalDateKey, getRangeDates, getTodayKey } from '@/lib/dates';
import { displayValueToKg, roundTo } from '@/lib/units';
import type {
  FitnessDailySummary,
  FitnessRecord,
  FitnessRecordType,
  FitnessUnit,
  RawHealthConnectRecord,
} from '@/types/fitness';

const KCAL_PER_KJ = 0.239005736;

export function normalizeWeightToKg(value: number, unit: string): number | null {
  if (!Number.isFinite(value) || value <= 0) return null;
  const u = unit.trim().toLowerCase();
  if (u === 'kg' || u === 'kilogram' || u === 'kilograms') {
    return roundTo(value, 3);
  }
  if (u === 'lb' || u === 'lbs' || u === 'pound' || u === 'pounds') {
    return displayValueToKg(value, 'lb');
  }
  if (u === 'g' || u === 'gram' || u === 'grams') {
    return roundTo(value / 1000, 3);
  }
  return null;
}

export function normalizeEnergyToKcal(value: number, unit: string): number | null {
  if (!Number.isFinite(value) || value < 0) return null;
  const u = unit.trim().toLowerCase();
  if (u === 'kcal' || u === 'kilocalorie' || u === 'kilocalories') {
    return roundTo(value, 1);
  }
  if (u === 'kj' || u === 'kilojoule' || u === 'kilojoules') {
    return roundTo(value * KCAL_PER_KJ, 1);
  }
  if (u === 'cal' || u === 'calorie' || u === 'calories') {
    return roundTo(value / 1000, 1);
  }
  return null;
}

export function normalizeUtcTimestamp(isoOrDate: string): string | null {
  const ms = Date.parse(isoOrDate);
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toISOString();
}

export function getLocalDayFromUtc(utcIso: string): string | null {
  const ms = Date.parse(utcIso);
  if (Number.isNaN(ms)) return null;
  return formatLocalDateKey(new Date(ms));
}

export function formatLocalTimeFromUtc(utcIso: string): string {
  const ms = Date.parse(utcIso);
  if (Number.isNaN(ms)) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(ms));
}

function isValidFitnessRecordType(value: string): value is FitnessRecordType {
  return (
    value === 'steps' ||
    value === 'active_calories' ||
    value === 'weight' ||
    value === 'exercise'
  );
}

export function normalizeHealthConnectRecord(
  raw: RawHealthConnectRecord,
  userId: string = 'local',
  syncedAtIso: string = new Date().toISOString()
): FitnessRecord | null {
  if (!isValidFitnessRecordType(raw.record_type)) return null;

  const startUtc = normalizeUtcTimestamp(raw.start_time);
  const endUtc = normalizeUtcTimestamp(raw.end_time || raw.start_time);
  if (!startUtc || !endUtc) return null;

  const safeEndUtc =
    Date.parse(endUtc) >= Date.parse(startUtc) ? endUtc : startUtc;

  let normalizedValue: number | null = null;
  let normalizedUnit: FitnessUnit;

  switch (raw.record_type) {
    case 'steps': {
      if (!Number.isFinite(raw.value) || raw.value <= 0) return null;
      normalizedValue = Math.round(raw.value);
      normalizedUnit = 'steps';
      break;
    }
    case 'active_calories': {
      normalizedValue = normalizeEnergyToKcal(raw.value, raw.unit);
      if (normalizedValue === null || normalizedValue <= 0) return null;
      normalizedUnit = 'kcal';
      break;
    }
    case 'weight': {
      normalizedValue = normalizeWeightToKg(raw.value, raw.unit);
      if (normalizedValue === null || normalizedValue < 20 || normalizedValue > 350) {
        return null;
      }
      normalizedUnit = 'kg';
      break;
    }
    case 'exercise': {
      if (!Number.isFinite(raw.value) || raw.value <= 0) return null;
      const unitLower = raw.unit.trim().toLowerCase();
      if (unitLower === 'seconds' || unitLower === 's') {
        normalizedValue = Math.max(1, Math.round(raw.value / 60));
      } else if (unitLower === 'hours' || unitLower === 'h') {
        normalizedValue = Math.max(1, Math.round(raw.value * 60));
      } else {
        normalizedValue = Math.max(1, Math.round(raw.value));
      }
      normalizedUnit = 'minutes';
      break;
    }
  }

  const sourceApp = raw.source_app?.trim() || 'Health Connect';
  const externalId =
    raw.external_record_id?.trim() ||
    `${raw.record_type}_${sourceApp.toLowerCase().replace(/\s+/g, '_')}_${startUtc}_${safeEndUtc}`;

  return {
    user_id: userId || 'local',
    record_type: raw.record_type,
    value: normalizedValue,
    unit: normalizedUnit,
    start_time: startUtc,
    end_time: safeEndUtc,
    source_app: sourceApp,
    source_device: raw.source_device?.trim() || null,
    external_record_id: externalId,
    synced_at: normalizeUtcTimestamp(syncedAtIso) ?? new Date().toISOString(),
    title: raw.title?.trim() || null,
  };
}

export function getRecordIdempotencyKey(
  record: Pick<FitnessRecord, 'record_type' | 'external_record_id'>
): string {
  return `${record.record_type}::${record.external_record_id}`;
}

/**
 * Merges incoming normalized records into existing records idempotently,
 * preventing duplicates on repeated syncs while updating changed values.
 */
export function mergeNormalizedFitnessRecords(
  existing: FitnessRecord[],
  incoming: FitnessRecord[]
): FitnessRecord[] {
  const byKey = new Map<string, FitnessRecord>();
  for (const item of existing) {
    byKey.set(getRecordIdempotencyKey(item), item);
  }
  for (const item of incoming) {
    byKey.set(getRecordIdempotencyKey(item), item);
  }

  return Array.from(byKey.values()).sort((a, b) =>
    a.start_time.localeCompare(b.start_time)
  );
}

function getOverlapRatio(
  aStartMs: number,
  aEndMs: number,
  bStartMs: number,
  bEndMs: number
): number {
  const overlapStart = Math.max(aStartMs, bStartMs);
  const overlapEnd = Math.min(aEndMs, bEndMs);
  const overlapMs = Math.max(0, overlapEnd - overlapStart);
  if (overlapMs === 0) return 0;
  const minDur = Math.max(1, Math.min(aEndMs - aStartMs, bEndMs - bStartMs));
  return overlapMs / minDur;
}

function sourcePriority(sourceApp: string): number {
  const lower = sourceApp.toLowerCase();
  if (lower.includes('samsung')) return 3;
  if (lower.includes('google fit')) return 2;
  return 1;
}

function deduplicateIntervalRecords(records: FitnessRecord[]): FitnessRecord[] {
  if (records.length <= 1) return records;

  // Prefer Health Connect pre-aggregated daily bucket if present for this day
  const aggregated = records.filter((r) =>
    r.external_record_id.startsWith('hc_')
  );
  if (aggregated.length > 0) {
    return [aggregated[aggregated.length - 1]];
  }

  // Otherwise prevent double counting overlapping windows from Samsung Health & Google Fit
  const sorted = [...records].sort(
    (a, b) =>
      sourcePriority(b.source_app) - sourcePriority(a.source_app) ||
      Date.parse(a.start_time) - Date.parse(b.start_time)
  );

  const kept: FitnessRecord[] = [];
  for (const candidate of sorted) {
    const cStart = Date.parse(candidate.start_time);
    const cEnd = Math.max(cStart + 1000, Date.parse(candidate.end_time));

    const overlapsExisting = kept.some((existing) => {
      const eStart = Date.parse(existing.start_time);
      const eEnd = Math.max(eStart + 1000, Date.parse(existing.end_time));
      // Same source records are sequential buckets; different sources with >=50% overlap are duplicates
      if (existing.source_app === candidate.source_app) {
        return getOverlapRatio(eStart, eEnd, cStart, cEnd) >= 0.8;
      }
      return getOverlapRatio(eStart, eEnd, cStart, cEnd) >= 0.5;
    });

    if (!overlapsExisting) {
      kept.push(candidate);
    }
  }

  // If two separate apps reported non-overlapping partial totals on the same day without HC aggregation,
  // group by source and take the highest authoritative source to avoid summing Samsung + Fit.
  const distinctSources = new Set(kept.map((k) => k.source_app));
  if (distinctSources.size > 1) {
    const totalsBySource = new Map<string, { sum: number; items: FitnessRecord[] }>();
    for (const item of kept) {
      const bucket = totalsBySource.get(item.source_app) ?? { sum: 0, items: [] };
      bucket.sum += item.value;
      bucket.items.push(item);
      totalsBySource.set(item.source_app, bucket);
    }
    let bestSourceItems: FitnessRecord[] = [];
    let bestScore = -1;
    for (const [src, entry] of totalsBySource.entries()) {
      const score = sourcePriority(src) * 1_000_000 + entry.sum;
      if (score > bestScore) {
        bestScore = score;
        bestSourceItems = entry.items;
      }
    }
    return bestSourceItems;
  }

  return kept;
}

function deduplicateExerciseSessions(records: FitnessRecord[]): FitnessRecord[] {
  if (records.length <= 1) return records;

  const sorted = [...records].sort((a, b) => {
    const titleScoreA = a.title ? 1 : 0;
    const titleScoreB = b.title ? 1 : 0;
    if (titleScoreA !== titleScoreB) return titleScoreB - titleScoreA;
    if (b.value !== a.value) return b.value - a.value;
    return sourcePriority(b.source_app) - sourcePriority(a.source_app);
  });

  const kept: FitnessRecord[] = [];
  for (const candidate of sorted) {
    const cStart = Date.parse(candidate.start_time);
    const cEnd = Math.max(cStart + 60_000, Date.parse(candidate.end_time));
    const overlaps = kept.some((existing) => {
      const eStart = Date.parse(existing.start_time);
      const eEnd = Math.max(eStart + 60_000, Date.parse(existing.end_time));
      return getOverlapRatio(eStart, eEnd, cStart, cEnd) >= 0.6;
    });
    if (!overlaps) {
      kept.push(candidate);
    }
  }
  return kept;
}

/**
 * Builds local-calendar-day summaries from normalized UTC fitness records.
 */
export function buildFitnessDailySummaries(
  records: FitnessRecord[]
): Record<string, FitnessDailySummary> {
  const byDay = new Map<string, FitnessRecord[]>();

  for (const rec of records) {
    const dayKey = getLocalDayFromUtc(rec.start_time);
    if (!dayKey) continue;
    const list = byDay.get(dayKey) ?? [];
    list.push(rec);
    byDay.set(dayKey, list);
  }

  const summaries: Record<string, FitnessDailySummary> = {};

  for (const [date, dayRecords] of byDay.entries()) {
    const stepRecords = deduplicateIntervalRecords(
      dayRecords.filter((r) => r.record_type === 'steps')
    );
    const calorieRecords = deduplicateIntervalRecords(
      dayRecords.filter((r) => r.record_type === 'active_calories')
    );
    const weightRecords = dayRecords
      .filter((r) => r.record_type === 'weight')
      .sort((a, b) => Date.parse(b.start_time) - Date.parse(a.start_time));
    const exerciseRecords = deduplicateExerciseSessions(
      dayRecords.filter((r) => r.record_type === 'exercise')
    );

    const stepsTotal =
      stepRecords.length > 0
        ? Math.round(stepRecords.reduce((acc, r) => acc + r.value, 0))
        : null;
    const stepsSource =
      stepRecords.length > 0
        ? Array.from(new Set(stepRecords.map((r) => r.source_app))).join(', ')
        : null;

    const caloriesTotal =
      calorieRecords.length > 0
        ? Math.round(calorieRecords.reduce((acc, r) => acc + r.value, 0))
        : null;
    const caloriesSource =
      calorieRecords.length > 0
        ? Array.from(new Set(calorieRecords.map((r) => r.source_app))).join(', ')
        : null;

    const latestWeight = weightRecords[0] ?? null;

    const exerciseMinutes =
      exerciseRecords.length > 0
        ? Math.round(exerciseRecords.reduce((acc, r) => acc + r.value, 0))
        : 0;
    const exerciseSources = Array.from(
      new Set(exerciseRecords.map((r) => r.source_app))
    );

    summaries[date] = {
      date,
      steps: stepsTotal,
      stepsSource,
      activeCaloriesKcal: caloriesTotal,
      activeCaloriesSource: caloriesSource,
      latestWeightKg: latestWeight ? latestWeight.value : null,
      latestWeightTime: latestWeight ? latestWeight.start_time : null,
      latestWeightSource: latestWeight ? latestWeight.source_app : null,
      exerciseMinutes,
      exerciseCount: exerciseRecords.length,
      exerciseSources,
    };
  }

  return summaries;
}

export function getLatestImportedWeight(
  records: FitnessRecord[]
): FitnessRecord | null {
  const weights = records
    .filter((r) => r.record_type === 'weight')
    .sort((a, b) => Date.parse(b.start_time) - Date.parse(a.start_time));
  return weights[0] ?? null;
}

export function getFitnessRangeSummaries(
  summariesByDate: Record<string, FitnessDailySummary>,
  daysCount: 7 | 30,
  todayKey: string = getTodayKey()
): FitnessDailySummary[] {
  const startKey = addDays(todayKey, -(daysCount - 1));
  const dates = getRangeDates(startKey, todayKey);

  return dates.map(
    (date) =>
      summariesByDate[date] ?? {
        date,
        steps: null,
        stepsSource: null,
        activeCaloriesKcal: null,
        activeCaloriesSource: null,
        latestWeightKg: null,
        latestWeightTime: null,
        latestWeightSource: null,
        exerciseMinutes: 0,
        exerciseCount: 0,
        exerciseSources: [],
      }
  );
}

export interface WeightComparisonResult {
  date: string;
  manualWeightKg: number;
  importedWeightKg: number;
  importedSource: string | null;
  differenceKg: number; // imported - manual
  hasSignificantDifference: boolean;
}

export function compareManualAndImportedWeight(
  date: string,
  manualWeightKg: number | null,
  summary: FitnessDailySummary | undefined
): WeightComparisonResult | null {
  if (
    manualWeightKg === null ||
    !summary ||
    summary.latestWeightKg === null
  ) {
    return null;
  }

  const diff = roundTo(summary.latestWeightKg - manualWeightKg, 2);
  return {
    date,
    manualWeightKg,
    importedWeightKg: summary.latestWeightKg,
    importedSource: summary.latestWeightSource,
    differenceKg: diff,
    hasSignificantDifference: Math.abs(diff) >= 0.05,
  };
}
