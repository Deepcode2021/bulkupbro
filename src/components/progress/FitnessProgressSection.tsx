'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Eye,
  EyeOff,
  Flame,
  Footprints,
  Scale,
} from 'lucide-react';
import { FitnessBarChart } from '@/components/charts/FitnessBarChart';
import { useBulkLog } from '@/context/BulkLogContext';
import { useFitness } from '@/context/FitnessContext';
import { formatShortDate } from '@/lib/dates';
import {
  compareManualAndImportedWeight,
  getFitnessRangeSummaries,
} from '@/lib/fitness/normalization';
import { formatWeight, formatWeightDelta } from '@/lib/units';

export function FitnessProgressSection() {
  const { data, todayKey } = useBulkLog();
  const { fitnessData, summariesByDate, toggleShowImportedData } = useFitness();
  const [rangeDays, setRangeDays] = useState<7 | 30>(7);

  const unit = data.profile.weightUnit;
  const visible = fitnessData.connection.showImportedData;

  const rangeSummaries = useMemo(
    () => getFitnessRangeSummaries(summariesByDate, rangeDays, todayKey),
    [rangeDays, summariesByDate, todayKey]
  );

  const stepPoints = useMemo(
    () =>
      rangeSummaries.map((s) => ({
        date: s.date,
        value: s.steps,
        source: s.stepsSource,
      })),
    [rangeSummaries]
  );

  const caloriePoints = useMemo(
    () =>
      rangeSummaries.map((s) => ({
        date: s.date,
        value: s.activeCaloriesKcal,
        source: s.activeCaloriesSource,
      })),
    [rangeSummaries]
  );

  const hasSteps = stepPoints.some((p) => p.value !== null && p.value > 0);
  const hasCalories = caloriePoints.some((p) => p.value !== null && p.value > 0);

  const avgSteps = useMemo(() => {
    const valid = stepPoints.filter((p) => p.value !== null && p.value > 0);
    if (valid.length === 0) return null;
    return Math.round(
      valid.reduce((acc, p) => acc + (p.value ?? 0), 0) / valid.length
    );
  }, [stepPoints]);

  const avgActiveCal = useMemo(() => {
    const valid = caloriePoints.filter((p) => p.value !== null && p.value > 0);
    if (valid.length === 0) return null;
    return Math.round(
      valid.reduce((acc, p) => acc + (p.value ?? 0), 0) / valid.length
    );
  }, [caloriePoints]);

  const weightComparisons = useMemo(() => {
    const dates = new Set([
      ...Object.keys(data.records),
      ...Object.keys(summariesByDate),
    ]);
    return Array.from(dates)
      .sort((a, b) => b.localeCompare(a))
      .map((date) => {
        const manualKg = data.records[date]?.weightKg ?? null;
        const summary = summariesByDate[date];
        const comp = compareManualAndImportedWeight(date, manualKg, summary);
        if (!manualKg && summary?.latestWeightKg == null) return null;
        return {
          date,
          manualKg,
          importedKg: summary?.latestWeightKg ?? null,
          importedSource: summary?.latestWeightSource ?? null,
          diffKg: comp?.differenceKg ?? null,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .slice(0, 10);
  }, [data.records, summariesByDate]);

  const hasImportedWeights = weightComparisons.some(
    (w) => w.importedKg !== null
  );

  return (
    <section
      aria-labelledby="imported-fitness-heading"
      className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#B7F36B]" />
            <h2
              id="imported-fitness-heading"
              className="text-base font-semibold tracking-tight text-[#F5F5F0]"
            >
              Imported Fitness Activity
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#969B94]">
            Companion-synced Health Connect data (Samsung Health &amp; Google Fit), kept separate from meal calorie targets.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {visible ? (
            <div className="inline-flex rounded-xl border border-[#2A2E2A] bg-[#101110] p-1">
              {([7, 30] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setRangeDays(days)}
                  className={
                    rangeDays === days
                      ? 'rounded-lg bg-[#202320] px-2.5 py-1 text-xs font-semibold text-[#B7F36B]'
                      : 'rounded-lg px-2.5 py-1 text-xs font-medium text-[#969B94] hover:text-[#F5F5F0]'
                  }
                >
                  {days}D
                </button>
              ))}
            </div>
          ) : null}

          <button
            type="button"
            onClick={toggleShowImportedData}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A2E2A] bg-[#202320] px-3 py-1.5 text-xs font-medium text-[#F5F5F0] transition-colors hover:bg-[#262A26]"
          >
            {visible ? (
              <>
                <EyeOff className="h-3.5 w-3.5 text-[#969B94]" />
                <span>Hide</span>
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5 text-[#B7F36B]" />
                <span>Show</span>
              </>
            )}
          </button>
        </div>
      </div>

      {!visible ? (
        <div className="mt-4 rounded-xl border border-dashed border-[#2A2E2A] bg-[#202320]/40 px-4 py-4 text-xs text-[#969B94]">
          Imported fitness charts are hidden. Click <strong className="text-[#F5F5F0]">Show</strong> above or manage visibility in{' '}
          <Link href="/profile#fitness-connections" className="text-[#B7F36B] hover:underline">
            Profile → Fitness Connections
          </Link>
          .
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Daily Steps */}
            <div className="rounded-xl border border-[#2A2E2A] bg-[#202320]/70 p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Footprints className="h-4 w-4 text-[#B7F36B]" />
                  <h3 className="text-sm font-semibold text-[#F5F5F0]">
                    Daily Steps
                  </h3>
                </div>
                <span className="text-xs tabular-nums text-[#969B94]">
                  {avgSteps !== null
                    ? `Avg: ${avgSteps.toLocaleString('en-US')}`
                    : 'No steps yet'}
                </span>
              </div>

              {hasSteps ? (
                <FitnessBarChart
                  points={stepPoints}
                  unitLabel="steps"
                  accentColor="#B7F36B"
                  ariaLabel="Daily steps chart"
                />
              ) : (
                <div className="flex h-36 items-center justify-center rounded-lg border border-dashed border-[#2A2E2A] text-center text-xs text-[#696E67]">
                  No imported step records in the last {rangeDays} days.
                </div>
              )}
            </div>

            {/* Daily Active Calories */}
            <div className="rounded-xl border border-[#2A2E2A] bg-[#202320]/70 p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Flame className="h-4 w-4 text-[#E6B86A]" />
                  <h3 className="text-sm font-semibold text-[#F5F5F0]">
                    Daily Active Calories
                  </h3>
                </div>
                <span className="text-xs tabular-nums text-[#969B94]">
                  {avgActiveCal !== null
                    ? `Avg: ${avgActiveCal.toLocaleString('en-US')} kcal`
                    : 'No active burn yet'}
                </span>
              </div>

              {hasCalories ? (
                <FitnessBarChart
                  points={caloriePoints}
                  unitLabel="kcal"
                  accentColor="#E6B86A"
                  ariaLabel="Daily active calories chart"
                />
              ) : (
                <div className="flex h-36 items-center justify-center rounded-lg border border-dashed border-[#2A2E2A] text-center text-xs text-[#696E67]">
                  No imported active calorie records in the last {rangeDays} days.
                </div>
              )}
            </div>
          </div>

          {/* Manual vs Imported Weight Comparison */}
          <div className="rounded-xl border border-[#2A2E2A] bg-[#202320]/70 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-[#B7F36B]" />
                <h3 className="text-sm font-semibold text-[#F5F5F0]">
                  Manual vs Imported Weight Readings
                </h3>
              </div>
              <span className="text-[11px] text-[#969B94]">
                Manual entries are never overwritten automatically
              </span>
            </div>

            {hasImportedWeights ? (
              <div className="space-y-2">
                {weightComparisons.map((row) => (
                  <div
                    key={row.date}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2A2E2A] bg-[#181A18] px-3.5 py-2 text-xs"
                  >
                    <span className="font-medium text-[#F5F5F0]">
                      {formatShortDate(row.date)}
                    </span>
                    <div className="flex flex-wrap items-center gap-4 tabular-nums">
                      <span className="text-[#969B94]">
                        Manual:{' '}
                        <strong className="text-[#F5F5F0]">
                          {row.manualKg !== null
                            ? formatWeight(row.manualKg, unit)
                            : '—'}
                        </strong>
                      </span>
                      <span className="text-[#969B94]">
                        Imported
                        {row.importedSource ? ` (${row.importedSource})` : ''}:{' '}
                        <strong className="text-[#F5F5F0]">
                          {row.importedKg !== null
                            ? formatWeight(row.importedKg, unit)
                            : '—'}
                        </strong>
                      </span>
                      {row.diffKg !== null ? (
                        <span
                          className={
                            Math.abs(row.diffKg) < 0.05
                              ? 'text-[#696E67]'
                              : 'font-semibold text-[#E6B86A]'
                          }
                        >
                          {Math.abs(row.diffKg) < 0.05
                            ? 'Match'
                            : formatWeightDelta(row.diffKg, unit)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-[#2A2E2A] px-3.5 py-4 text-center text-xs text-[#696E67]">
                No imported weight readings yet. Weight entries uploaded by the Android companion via Cloud Sync will appear here for comparison.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
