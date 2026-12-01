'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Flame,
  Footprints,
  RefreshCw,
  Scale,
} from 'lucide-react';
import { useBulkLog } from '@/context/BulkLogContext';
import { useFitness } from '@/context/FitnessContext';
import {
  compareManualAndImportedWeight,
  formatLocalTimeFromUtc,
  getLatestImportedWeight,
} from '@/lib/fitness/normalization';
import { formatWeight, formatWeightDelta } from '@/lib/units';

export function FitnessActivityCard() {
  const { data, todayKey, setWeightEntry, showToast } = useBulkLog();
  const {
    isHydrated,
    isCloudConfigured,
    cloudSession,
    fitnessData,
    summariesByDate,
    isSyncing,
    syncFromCloud,
    recordWeightResolution,
  } = useFitness();

  const [dismissedConflict, setDismissedConflict] = useState(false);

  const unit = data.profile.weightUnit;
  const todaySummary = summariesByDate[todayKey];
  const latestImported = useMemo(
    () => getLatestImportedWeight(fitnessData.records),
    [fitnessData.records]
  );

  const manualTodayKg = data.records[todayKey]?.weightKg ?? null;
  const weightComparison = useMemo(
    () => compareManualAndImportedWeight(todayKey, manualTodayKg, todaySummary),
    [manualTodayKg, todayKey, todaySummary]
  );

  const existingResolution = fitnessData.weightResolutions[todayKey];
  const showWeightConflict =
    Boolean(weightComparison?.hasSignificantDifference) &&
    !dismissedConflict &&
    !(
      existingResolution &&
      existingResolution.manualWeightKg === weightComparison?.manualWeightKg &&
      existingResolution.importedWeightKg === weightComparison?.importedWeightKg
    );

  if (!isHydrated || !fitnessData.connection.showImportedData) {
    return null;
  }

  const hasAnyImportedData = fitnessData.records.length > 0;
  const canRefreshCloud = isCloudConfigured && Boolean(cloudSession);

  const latestWeightDisplay =
    todaySummary?.latestWeightKg !== null &&
    todaySummary?.latestWeightKg !== undefined
      ? formatWeight(todaySummary.latestWeightKg, unit)
      : latestImported
        ? formatWeight(latestImported.value, unit)
        : '—';

  const latestWeightSource =
    todaySummary?.latestWeightSource ?? latestImported?.source_app ?? null;

  return (
    <section
      aria-labelledby="fitness-activity-heading"
      className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#202320] text-[#B7F36B]">
            <Activity className="h-3.5 w-3.5" />
          </span>
          <div>
            <h2
              id="fitness-activity-heading"
              className="text-base font-semibold tracking-tight text-[#F5F5F0]"
            >
              Fitness Activity
            </h2>
            <p className="text-[11px] text-[#969B94]">
              {fitnessData.connection.lastSyncAt
                ? `Last sync: ${formatLocalTimeFromUtc(fitnessData.connection.lastSyncAt)}`
                : isCloudConfigured
                  ? 'Companion sync · Not synced yet'
                  : 'Local-only mode · Companion sync inactive'}
            </p>
          </div>
        </div>

        {canRefreshCloud ? (
          <button
            type="button"
            onClick={() => void syncFromCloud()}
            disabled={isSyncing}
            aria-label="Refresh synced fitness activity"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A2E2A] bg-[#202320] px-2.5 py-1.5 text-xs font-medium text-[#F5F5F0] transition-colors hover:border-[#3A403A] hover:bg-[#262A26] disabled:opacity-60"
          >
            <RefreshCw className={`h-3 w-3 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Syncing' : 'Refresh'}</span>
          </button>
        ) : (
          <Link
            href="/profile#fitness-connections"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#969B94] hover:text-[#B7F36B]"
          >
            Setup
            <ArrowRight className="h-3 w-3" />
          </Link>
        )}
      </div>

      {hasAnyImportedData || canRefreshCloud ? (
        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-[#2A2E2A] bg-[#202320] p-3">
              <div className="flex items-center gap-1.5 text-[11px] text-[#969B94]">
                <Footprints className="h-3 w-3 text-[#B7F36B]" />
                <span>Steps</span>
              </div>
              <p className="mt-1.5 text-base font-semibold tabular-nums text-[#F5F5F0]">
                {todaySummary?.steps !== null && todaySummary?.steps !== undefined
                  ? todaySummary.steps.toLocaleString('en-US')
                  : '—'}
              </p>
            </div>

            <div className="rounded-xl border border-[#2A2E2A] bg-[#202320] p-3">
              <div className="flex items-center gap-1.5 text-[11px] text-[#969B94]">
                <Flame className="h-3 w-3 text-[#E6B86A]" />
                <span>Active</span>
              </div>
              <p className="mt-1.5 text-base font-semibold tabular-nums text-[#F5F5F0]">
                {todaySummary?.activeCaloriesKcal !== null &&
                todaySummary?.activeCaloriesKcal !== undefined
                  ? `${todaySummary.activeCaloriesKcal.toLocaleString('en-US')}`
                  : '—'}
                {todaySummary?.activeCaloriesKcal !== null &&
                todaySummary?.activeCaloriesKcal !== undefined ? (
                  <span className="ml-0.5 text-[10px] font-normal text-[#969B94]">
                    kcal
                  </span>
                ) : null}
              </p>
            </div>

            <div className="rounded-xl border border-[#2A2E2A] bg-[#202320] p-3">
              <div className="flex items-center gap-1.5 text-[11px] text-[#969B94]">
                <Scale className="h-3 w-3 text-[#969B94]" />
                <span>Imported Wt</span>
              </div>
              <p className="mt-1.5 text-base font-semibold tabular-nums text-[#F5F5F0]">
                {latestWeightDisplay}
              </p>
              {latestWeightSource ? (
                <p className="mt-0.5 truncate text-[10px] text-[#696E67]">
                  {latestWeightSource}
                </p>
              ) : null}
            </div>
          </div>

          <p className="text-[11px] text-[#696E67]">
            Activity calories are tracked separately and never subtracted from your meal calorie target.
          </p>

          {/* Manual vs Imported Weight Conflict Resolution */}
          {showWeightConflict && weightComparison ? (
            <div className="rounded-xl border border-[#E6B86A]/35 bg-[#E6B86A]/10 p-3.5">
              <p className="text-xs font-semibold text-[#F5F5F0]">
                Manual vs imported weight differs (
                {formatWeightDelta(weightComparison.differenceKg, unit)})
              </p>
              <p className="mt-1 text-[11px] text-[#969B94]">
                Manual today:{' '}
                <strong className="text-[#F5F5F0]">
                  {formatWeight(weightComparison.manualWeightKg, unit)}
                </strong>{' '}
                · Imported ({weightComparison.importedSource ?? 'Health Connect'}):{' '}
                <strong className="text-[#F5F5F0]">
                  {formatWeight(weightComparison.importedWeightKg, unit)}
                </strong>
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    recordWeightResolution(
                      todayKey,
                      'manual',
                      weightComparison.manualWeightKg,
                      weightComparison.importedWeightKg
                    );
                    setDismissedConflict(true);
                    showToast('Kept manual bodyweight entry', 'info');
                  }}
                  className="rounded-lg border border-[#2A2E2A] bg-[#202320] px-2.5 py-1.5 text-[11px] font-medium text-[#F5F5F0] hover:bg-[#262A26]"
                >
                  Keep Manual ({formatWeight(weightComparison.manualWeightKg, unit)})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWeightEntry(todayKey, weightComparison.importedWeightKg);
                    recordWeightResolution(
                      todayKey,
                      'imported',
                      weightComparison.manualWeightKg,
                      weightComparison.importedWeightKg
                    );
                    setDismissedConflict(true);
                    showToast(
                      `Updated today's weight to ${formatWeight(weightComparison.importedWeightKg, unit)}`
                    );
                  }}
                  className="rounded-lg bg-[#B7F36B] px-2.5 py-1.5 text-[11px] font-semibold text-[#101110] hover:bg-[#C6F785]"
                >
                  Use Imported ({formatWeight(weightComparison.importedWeightKg, unit)})
                </button>
              </div>
            </div>
          ) : null}

          {manualTodayKg === null &&
          todaySummary?.latestWeightKg !== null &&
          todaySummary?.latestWeightKg !== undefined ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#2A2E2A] bg-[#202320]/70 px-3 py-2 text-xs">
              <span className="text-[#969B94]">
                Imported today:{' '}
                <strong className="text-[#F5F5F0]">
                  {formatWeight(todaySummary.latestWeightKg, unit)}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  const importedKg = todaySummary.latestWeightKg;
                  if (importedKg === null) return;
                  setWeightEntry(todayKey, importedKg);
                  showToast(
                    `Logged ${formatWeight(importedKg, unit)} from ${todaySummary.latestWeightSource ?? 'Health Connect'}`
                  );
                }}
                className="rounded-lg bg-[#B7F36B]/15 px-2.5 py-1 text-[11px] font-semibold text-[#B7F36B] hover:bg-[#B7F36B]/25"
              >
                Use for Today
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-[#2A2E2A] bg-[#202320]/40 px-3.5 py-3">
          <p className="text-xs text-[#969B94]">
            Configure Cloud Sync in Profile and connect an independent Android Health Connect sync companion to display Samsung Health &amp; Google Fit activity here.
          </p>
          <Link
            href="/profile#fitness-connections"
            className="text-xs font-semibold text-[#B7F36B] hover:underline"
          >
            Setup Fitness Sync
          </Link>
        </div>
      )}
    </section>
  );
}
