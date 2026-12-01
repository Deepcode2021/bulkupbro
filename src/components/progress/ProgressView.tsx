'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  BarChart3,
  CalendarCheck2,
  CheckCircle2,
  CupSoda,
  Dumbbell,
  Info,
  Scale,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { CalorieBarChart } from '@/components/charts/CalorieBarChart';
import { WeightLineChart } from '@/components/charts/WeightLineChart';
import { WeightModal } from '@/components/modals/WeightModal';
import { FitnessProgressSection } from '@/components/progress/FitnessProgressSection';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { useBulkLog } from '@/context/BulkLogContext';
import {
  getAverageCaloriesInSeries,
  getCalorieChartSeries,
  getMilestones,
  getProgressInsights,
  getWeeklyComparison,
  getWeeklyConsistency,
  getWeeklySummaryMetrics,
  getWeightChartSeries,
  getWeightSummary,
} from '@/lib/analytics';
import { formatShortDate, formatWeekdayShort } from '@/lib/dates';
import { formatCalories, formatWeight, formatWeightDelta } from '@/lib/units';
import {
  type CalorieRange,
  MEAL_CATEGORIES,
  type WeightRange,
} from '@/types/bulklog';

const WEIGHT_RANGES: Array<{ value: WeightRange; label: string }> = [
  { value: '7d', label: '7D' },
  { value: '30d', label: '30D' },
  { value: '3m', label: '3M' },
  { value: '1y', label: '1Y' },
  { value: 'all', label: 'All' },
];

const CALORIE_RANGES: Array<{ value: CalorieRange; label: string }> = [
  { value: '7d', label: '7D' },
  { value: '30d', label: '30D' },
  { value: '3m', label: '3M' },
];

function rangeDescription(range: WeightRange): string {
  switch (range) {
    case '7d':
      return 'Last 7 days';
    case '30d':
      return 'Last 30 days';
    case '3m':
      return 'Last 3 months';
    case '1y':
      return 'Last 1 year';
    case 'all':
      return 'All time';
  }
}

export function ProgressView() {
  const { isHydrated } = useBulkLog();
  if (!isHydrated) {
    return <PageSkeleton />;
  }
  return <ProgressViewContent />;
}

function ProgressViewContent() {
  const { data, todayKey, setWeightEntry, showToast } = useBulkLog();
  const [weightRange, setWeightRange] = useState<WeightRange>('30d');
  const [calorieRange, setCalorieRange] = useState<CalorieRange>('7d');
  const [weightModalOpen, setWeightModalOpen] = useState(false);

  const unit = data.profile.weightUnit;
  const calorieTarget = data.profile.dailyCalorieTarget;

  const weightSummary = useMemo(() => getWeightSummary(data), [data]);
  const weightSeries = useMemo(
    () => getWeightChartSeries(data, weightRange, todayKey),
    [data, weightRange, todayKey]
  );

  const calorieSeries = useMemo(
    () => getCalorieChartSeries(data, calorieRange, todayKey),
    [data, calorieRange, todayKey]
  );
  const avgCalories = useMemo(
    () => getAverageCaloriesInSeries(calorieSeries),
    [calorieSeries]
  );
  const hasAnyCaloriesInRange = useMemo(
    () => calorieSeries.some((d) => d.hasMeals && d.totalKcal > 0),
    [calorieSeries]
  );

  const weeklyComparison = useMemo(
    () => getWeeklyComparison(data, todayKey),
    [data, todayKey]
  );
  const weeklyReport = useMemo(
    () => getWeeklySummaryMetrics(data, todayKey),
    [data, todayKey]
  );
  const consistency = useMemo(
    () => getWeeklyConsistency(data, todayKey),
    [data, todayKey]
  );
  const insights = useMemo(
    () => getProgressInsights(data, unit, todayKey),
    [data, unit, todayKey]
  );
  const milestones = useMemo(
    () => getMilestones(data, unit),
    [data, unit]
  );

  const todayWeightKg = data.records[todayKey]?.weightKg ?? null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#969B94]">
            Analytics &amp; Trends
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#F5F5F0] sm:text-[28px]">
            Progress
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setWeightModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl border border-[#2A2E2A] bg-[#181A18] px-3.5 py-2 text-xs font-medium text-[#F5F5F0] transition-colors hover:border-[#3A403A] hover:bg-[#202320]"
        >
          <Scale className="h-3.5 w-3.5 text-[#B7F36B]" />
          {todayWeightKg !== null ? "Edit today's weight" : '+ Log Weight'}
        </button>
      </header>

      {/* A. Bodyweight Progress Chart */}
      <section
        aria-labelledby="weight-chart-heading"
        className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#B7F36B]" />
              <h2
                id="weight-chart-heading"
                className="text-base font-semibold tracking-tight text-[#F5F5F0]"
              >
                Bodyweight Progress
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-[#969B94]">
              {rangeDescription(weightRange)} · Hover or tap points for daily &amp; trend values
            </p>
          </div>

          <div
            role="group"
            aria-label="Weight chart date range"
            className="inline-flex rounded-xl border border-[#2A2E2A] bg-[#101110] p-1"
          >
            {WEIGHT_RANGES.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => setWeightRange(r.value)}
                className={
                  weightRange === r.value
                    ? 'rounded-lg bg-[#202320] px-2.5 py-1 text-xs font-semibold text-[#B7F36B] transition-colors'
                    : 'rounded-lg px-2.5 py-1 text-xs font-medium text-[#969B94] transition-colors hover:text-[#F5F5F0]'
                }
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {/* KPI summary row */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-3">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#969B94]">
              Current
            </span>
            <p className="mt-1 text-lg font-semibold tabular-nums text-[#F5F5F0]">
              {formatWeight(weightSummary.latestEntry?.weightKg, unit)}
            </p>
          </div>

          <div className="rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-3">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#969B94]">
              Starting
            </span>
            <p className="mt-1 text-lg font-semibold tabular-nums text-[#F5F5F0]">
              {formatWeight(weightSummary.startingWeightKg, unit)}
            </p>
          </div>

          <div className="rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-3">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#969B94]">
              Change
            </span>
            <p
              className={`mt-1 text-lg font-semibold tabular-nums ${
                weightSummary.deltaFromStartKg !== null &&
                weightSummary.deltaFromStartKg > 0
                  ? 'text-[#B7F36B]'
                  : 'text-[#F5F5F0]'
              }`}
            >
              {formatWeightDelta(weightSummary.deltaFromStartKg, unit)}
            </p>
          </div>

          <div className="rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-3">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#969B94]">
              Range
            </span>
            <p className="mt-1 text-lg font-semibold text-[#F5F5F0]">
              {rangeDescription(weightRange)}
            </p>
          </div>
        </div>

        {/* Chart or empty state */}
        <div className="mt-5">
          {weightSeries.length > 0 ? (
            <>
              <WeightLineChart
                points={weightSeries}
                unit={unit}
                targetWeightKg={data.profile.targetWeightKg}
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#969B94]">
                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#B7F36B]" />
                    Recorded weight
                  </span>
                  {weightSeries.length >= 3 ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-0.5 w-3.5 border-t-2 border-dashed border-[#F5F5F0]/60" />
                      7-day trend
                    </span>
                  ) : null}
                </div>
                {weightSeries.length === 1 ? (
                  <span>Log another weigh-in to build your trend line.</span>
                ) : (
                  <span>{weightSeries.length} weigh-ins in range</span>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#2A2E2A] bg-[#202320]/40 px-4 py-12 text-center">
              <Scale className="h-7 w-7 text-[#696E67]" />
              <p className="mt-3 text-sm font-medium text-[#F5F5F0]">
                {weightSummary.allWeightEntries.length === 0
                  ? 'Your progress chart will appear here once you log your weight.'
                  : `No weight entries recorded in the ${rangeDescription(weightRange).toLowerCase()}.`}
              </p>
              <p className="mt-1 max-w-sm text-xs text-[#969B94]">
                {weightSummary.allWeightEntries.length === 0
                  ? 'Log your first weigh-in on Today or right here to start tracking.'
                  : 'Try switching to All time or log a weigh-in today.'}
              </p>
              <button
                type="button"
                onClick={() => setWeightModalOpen(true)}
                className="mt-4 rounded-xl bg-[#B7F36B] px-4 py-2 text-xs font-semibold text-[#101110] transition-colors hover:bg-[#C6F785]"
              >
                + Log Weight
              </button>
            </div>
          )}
        </div>
      </section>

      {/* B. Calorie Intake Chart */}
      <section
        aria-labelledby="calorie-chart-heading"
        className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#B7F36B]" />
              <h2
                id="calorie-chart-heading"
                className="text-base font-semibold tracking-tight text-[#F5F5F0]"
              >
                Daily Calorie Intake
              </h2>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#969B94]">
              <span>
                Average recorded:{' '}
                <strong className="font-semibold tabular-nums text-[#F5F5F0]">
                  {avgCalories !== null ? formatCalories(avgCalories) : '—'}
                </strong>
              </span>
              {calorieTarget !== null ? (
                <span>
                  Target:{' '}
                  <strong className="font-medium tabular-nums text-[#F5F5F0]">
                    {formatCalories(calorieTarget)}
                  </strong>
                </span>
              ) : null}
            </div>
          </div>

          <div
            role="group"
            aria-label="Calorie chart date range"
            className="inline-flex rounded-xl border border-[#2A2E2A] bg-[#101110] p-1"
          >
            {CALORIE_RANGES.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => setCalorieRange(r.value)}
                className={
                  calorieRange === r.value
                    ? 'rounded-lg bg-[#202320] px-2.5 py-1 text-xs font-semibold text-[#B7F36B] transition-colors'
                    : 'rounded-lg px-2.5 py-1 text-xs font-medium text-[#969B94] transition-colors hover:text-[#F5F5F0]'
                }
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5">
          {hasAnyCaloriesInRange ? (
            <>
              <CalorieBarChart
                points={calorieSeries}
                targetCalories={calorieTarget}
              />
              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#969B94]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#B7F36B]" />
                  {calorieTarget !== null ? 'At or above target' : 'Logged day'}
                </span>
                {calorieTarget !== null ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#5A6557]" />
                    Below target
                  </span>
                ) : null}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#2A2E2A] bg-[#202320]/40 px-4 py-12 text-center">
              <BarChart3 className="h-7 w-7 text-[#696E67]" />
              <p className="mt-3 text-sm font-medium text-[#F5F5F0]">
                No meal calories logged in this range yet.
              </p>
              <p className="mt-1 max-w-sm text-xs text-[#969B94]">
                Log approximate meal totals on the Today dashboard to see your daily calorie intake chart.
              </p>
              <Link
                href="/"
                className="mt-4 rounded-xl border border-[#2A2E2A] bg-[#202320] px-4 py-2 text-xs font-semibold text-[#F5F5F0] transition-colors hover:bg-[#262A26]"
              >
                Go to Today
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* C. Weekly Weight Summary + Weekly Report */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section
          aria-labelledby="weekly-weight-heading"
          className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2
                id="weekly-weight-heading"
                className="text-base font-semibold tracking-tight text-[#F5F5F0]"
              >
                Weekly Weight Summary
              </h2>
              <p className="mt-0.5 text-xs text-[#969B94]">
                {formatShortDate(weeklyComparison.thisWeekStart)} –{' '}
                {formatShortDate(weeklyComparison.thisWeekEnd)} vs prior week
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-[#2A2E2A] bg-[#202320] px-4 py-3">
              <div>
                <p className="text-xs text-[#969B94]">This week&apos;s average</p>
                <p className="text-[11px] text-[#696E67]">
                  {weeklyComparison.thisWeekCount}{' '}
                  {weeklyComparison.thisWeekCount === 1 ? 'weigh-in' : 'weigh-ins'}
                </p>
              </div>
              <span className="text-lg font-semibold tabular-nums text-[#F5F5F0]">
                {formatWeight(weeklyComparison.thisWeekAverageKg, unit)}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[#2A2E2A] bg-[#202320] px-4 py-3">
              <div>
                <p className="text-xs text-[#969B94]">
                  Previous week&apos;s average
                </p>
                <p className="text-[11px] text-[#696E67]">
                  {weeklyComparison.previousWeekCount}{' '}
                  {weeklyComparison.previousWeekCount === 1
                    ? 'weigh-in'
                    : 'weigh-ins'}
                </p>
              </div>
              <span className="text-lg font-semibold tabular-nums text-[#F5F5F0]">
                {formatWeight(weeklyComparison.previousWeekAverageKg, unit)}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[#2A2E2A] bg-[#202320] px-4 py-3">
              <p className="text-xs text-[#969B94]">Weekly change</p>
              <span
                className={`text-lg font-semibold tabular-nums ${
                  weeklyComparison.changeKg !== null &&
                  weeklyComparison.changeKg > 0
                    ? 'text-[#B7F36B]'
                    : 'text-[#F5F5F0]'
                }`}
              >
                {weeklyComparison.changeKg !== null
                  ? formatWeightDelta(weeklyComparison.changeKg, unit)
                  : '—'}
              </span>
            </div>
          </div>

          {!weeklyComparison.hasReliableComparison ? (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#2A2E2A] bg-[#101110]/60 px-3.5 py-2.5 text-xs text-[#969B94]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#969B94]" />
              <span>
                More weigh-ins (at least 2 in each week) are needed for a reliable weekly average comparison.
              </span>
            </div>
          ) : null}
        </section>

        {/* Weekly Report Card */}
        <section
          aria-labelledby="weekly-report-heading"
          className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5"
        >
          <div>
            <h2
              id="weekly-report-heading"
              className="text-base font-semibold tracking-tight text-[#F5F5F0]"
            >
              This Week&apos;s Snapshot
            </h2>
            <p className="mt-0.5 text-xs text-[#969B94]">
              {formatShortDate(weeklyReport.weekStart)} –{' '}
              {formatShortDate(weeklyReport.weekEnd)}
            </p>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#2A2E2A] bg-[#202320] p-3.5">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#969B94]">
                Avg Calories
              </span>
              <p className="mt-1.5 text-lg font-semibold tabular-nums text-[#F5F5F0]">
                {weeklyReport.averageCalories !== null
                  ? formatCalories(weeklyReport.averageCalories)
                  : '—'}
              </p>
              <p className="mt-0.5 text-[11px] text-[#696E67]">
                Across {weeklyReport.calorieDaysLogged} logged{' '}
                {weeklyReport.calorieDaysLogged === 1 ? 'day' : 'days'}
              </p>
            </div>

            <div className="rounded-xl border border-[#2A2E2A] bg-[#202320] p-3.5">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#969B94]">
                Meals Logged
              </span>
              <p className="mt-1.5 text-lg font-semibold tabular-nums text-[#F5F5F0]">
                {weeklyReport.mealsLogged}{' '}
                <span className="text-xs font-normal text-[#969B94]">
                  / {weeklyReport.totalMealSlots}
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-[#696E67]">
                Weekly consistency
              </p>
            </div>

            <div className="rounded-xl border border-[#2A2E2A] bg-[#202320] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#969B94]">
                <Dumbbell className="h-3 w-3" />
                <span>Training</span>
              </div>
              <p className="mt-1.5 text-lg font-semibold tabular-nums text-[#F5F5F0]">
                {weeklyReport.trainedDays}{' '}
                <span className="text-xs font-normal text-[#969B94]">
                  {weeklyReport.trainedDays === 1 ? 'session' : 'sessions'}
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-[#696E67]">
                {weeklyReport.restDays} rest{' '}
                {weeklyReport.restDays === 1 ? 'day' : 'days'} noted
              </p>
            </div>

            <div className="rounded-xl border border-[#2A2E2A] bg-[#202320] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#969B94]">
                <CupSoda className="h-3 w-3" />
                <span>Evening Shakes</span>
              </div>
              <p className="mt-1.5 text-lg font-semibold tabular-nums text-[#F5F5F0]">
                {weeklyReport.shakesCompleted}{' '}
                <span className="text-xs font-normal text-[#969B94]">
                  {weeklyReport.shakesCompleted === 1 ? 'day' : 'days'}
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-[#696E67]">
                Checked off this week
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* D. Consistency Overview */}
      <section
        aria-labelledby="consistency-heading"
        className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <CalendarCheck2 className="h-4 w-4 text-[#B7F36B]" />
              <h2
                id="consistency-heading"
                className="text-base font-semibold tracking-tight text-[#F5F5F0]"
              >
                Consistency Overview
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-[#969B94]">
              <strong className="font-semibold text-[#F5F5F0]">
                {consistency.loggedCount} of {consistency.totalSlots}
              </strong>{' '}
              meal entries logged this week.
            </p>
          </div>

          <div className="flex items-center gap-3 text-[11px] text-[#969B94]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#B7F36B]" />
              Logged
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border border-[#3A403A] bg-[#202320]" />
              Missing
            </span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-7 gap-2">
          {consistency.days.map((day) => (
            <div
              key={day.date}
              className={
                day.isToday
                  ? 'rounded-xl border border-[#B7F36B]/40 bg-[#202320] p-2.5 text-center'
                  : day.isFuture
                    ? 'rounded-xl border border-[#2A2E2A]/60 bg-[#141614] p-2.5 text-center opacity-55'
                    : 'rounded-xl border border-[#2A2E2A] bg-[#202320] p-2.5 text-center'
              }
            >
              <span
                className={`block text-[11px] font-semibold ${
                  day.isToday ? 'text-[#B7F36B]' : 'text-[#F5F5F0]'
                }`}
              >
                {formatWeekdayShort(day.date)}
              </span>
              <span className="block text-[10px] text-[#696E67]">
                {formatShortDate(day.date)}
              </span>

              <div className="mt-2.5 space-y-1.5">
                {MEAL_CATEGORIES.map((cat) => {
                  const done = day.meals[cat.key];
                  return (
                    <div
                      key={cat.key}
                      title={`${cat.label}: ${done ? 'Logged' : 'Not logged'}`}
                      className="flex items-center justify-between gap-1.5 text-[10px]"
                    >
                      <span className="hidden text-[#969B94] sm:inline">
                        {cat.shortLabel}
                      </span>
                      <span
                        className={
                          done
                            ? 'h-2.5 flex-1 rounded-sm bg-[#B7F36B]'
                            : 'h-2.5 flex-1 rounded-sm border border-[#2E332E] bg-[#141614]'
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* E. Progress Insights & Milestones */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section
          aria-labelledby="insights-heading"
          className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#B7F36B]" />
            <h2
              id="insights-heading"
              className="text-base font-semibold tracking-tight text-[#F5F5F0]"
            >
              Progress Insights
            </h2>
          </div>

          {insights.length > 0 ? (
            <ul className="mt-4 space-y-2.5">
              {insights.map((insight) => (
                <li
                  key={insight.id}
                  className="flex items-start gap-2.5 rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-3 text-xs leading-relaxed text-[#F5F5F0]"
                >
                  <span
                    className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                      insight.tone === 'positive'
                        ? 'bg-[#B7F36B]'
                        : 'bg-[#969B94]'
                    }`}
                  />
                  <span>{insight.text}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-[#2A2E2A] bg-[#202320]/40 p-4 text-xs leading-relaxed text-[#969B94]">
              Log a few days of meals and weigh-ins to unlock factual insights about your calorie consistency and weight trend.
            </div>
          )}
        </section>

        <section
          aria-labelledby="milestones-heading"
          className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5"
        >
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-[#B7F36B]" />
            <h2
              id="milestones-heading"
              className="text-base font-semibold tracking-tight text-[#F5F5F0]"
            >
              Milestones
            </h2>
          </div>

          <div className="mt-4 space-y-2.5">
            {milestones.map((m) => (
              <div
                key={m.id}
                className={
                  m.achieved
                    ? 'rounded-xl border border-[#B7F36B]/30 bg-[#B7F36B]/[0.07] px-3.5 py-3'
                    : 'rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-3'
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 ${
                        m.achieved ? 'text-[#B7F36B]' : 'text-[#696E67]'
                      }`}
                    />
                    <span className="text-xs font-semibold text-[#F5F5F0]">
                      {m.title}
                    </span>
                  </div>
                  <span
                    className={`text-[11px] font-medium tabular-nums ${
                      m.achieved ? 'text-[#B7F36B]' : 'text-[#969B94]'
                    }`}
                  >
                    {m.achieved ? 'Achieved' : `${m.progressPct}%`}
                  </span>
                </div>
                <p className="mt-1 pl-6 text-[11px] text-[#969B94]">
                  {m.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Imported Health Connect Fitness Charts & Weight Comparison */}
      <FitnessProgressSection />

      <WeightModal
        open={weightModalOpen}
        onClose={() => setWeightModalOpen(false)}
        dateKey={todayKey}
        isToday
        unit={unit}
        initialWeightKg={todayWeightKg}
        referenceWeightKg={
          weightSummary.latestEntry?.weightKg ?? data.profile.startingWeightKg
        }
        onSave={(kg) => {
          setWeightEntry(todayKey, kg);
          showToast(`Weight saved · ${formatWeight(kg, unit)}`);
        }}
        onDelete={
          todayWeightKg !== null
            ? () => {
                setWeightEntry(todayKey, null);
                showToast("Today's weight removed", 'info');
              }
            : undefined
        }
      />
    </div>
  );
}
