'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Apple,
  ArrowRight,
  Award,
  Check,
  Coffee,
  CupSoda,
  Dumbbell,
  Moon,
  Pencil,
  Plus,
  Scale,
  Settings,
  Target,
  Utensils,
} from 'lucide-react';
import { CalorieTargetModal } from '@/components/modals/CalorieTargetModal';
import { MealModal } from '@/components/modals/MealModal';
import { WeightModal } from '@/components/modals/WeightModal';
import { FitnessActivityCard } from '@/components/today/FitnessActivityCard';
import { BrandMark } from '@/components/ui/BrandMark';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { useBulkLog } from '@/context/BulkLogContext';
import {
  calculateMealBudgets,
  getLastMealEntry,
  getMealTotalCalories,
  getMilestones,
  getWeightSummary,
} from '@/lib/analytics';
import { formatHeaderDate, formatShortDate, getGreeting } from '@/lib/dates';
import { formatCalories, formatWeight, formatWeightDelta } from '@/lib/units';
import {
  MEAL_CATEGORIES,
  type MealCategory,
  type ShakeStatus,
  type TrainingStatus,
} from '@/types/bulklog';

const MEAL_ICONS: Record<MealCategory, React.ComponentType<{ className?: string }>> = {
  breakfast: Coffee,
  lunch: Utensils,
  snacks: Apple,
  dinner: Moon,
};

export function TodayDashboard() {
  const { isHydrated } = useBulkLog();
  if (!isHydrated) {
    return <PageSkeleton />;
  }
  return <TodayDashboardContent />;
}

function TodayDashboardContent() {
  const {
    data,
    todayKey,
    setMealCalories,
    setWeightEntry,
    setShakeStatus,
    setTrainingStatus,
    updateProfile,
    showToast,
  } = useBulkLog();

  const [activeMealModal, setActiveMealModal] = useState<MealCategory | null>(
    null
  );
  const [weightModalOpen, setWeightModalOpen] = useState(false);
  const [targetModalOpen, setTargetModalOpen] = useState(false);

  const todayRecord = data.records[todayKey];
  const weightUnit = data.profile.weightUnit;
  const calorieTarget = data.profile.dailyCalorieTarget;

  const mealBudgets = useMemo(
    () =>
      calculateMealBudgets(calorieTarget, data.profile.mealCalorieSplit),
    [calorieTarget, data.profile.mealCalorieSplit]
  );

  const lastMealEntry = useMemo(
    () =>
      activeMealModal
        ? getLastMealEntry(data.records, activeMealModal, todayKey)
        : null,
    [activeMealModal, data.records, todayKey]
  );

  const weightSummary = useMemo(() => getWeightSummary(data), [data]);
  const milestones = useMemo(
    () => getMilestones(data, weightUnit),
    [data, weightUnit]
  );
  const achievedMilestones = useMemo(
    () => milestones.filter((m) => m.achieved),
    [milestones]
  );

  const totalCaloriesToday = todayRecord
    ? getMealTotalCalories(todayRecord.meals)
    : 0;

  const mealsLoggedCount = todayRecord
    ? MEAL_CATEGORIES.filter((m) => todayRecord.meals[m.key] !== null).length
    : 0;

  const todayWeightKg = todayRecord?.weightKg ?? null;
  const latestWeight = weightSummary.latestEntry;
  const previousWeight = weightSummary.previousEntry;

  const deltaDisplay =
    weightSummary.deltaFromPreviousKg !== null
      ? formatWeightDelta(weightSummary.deltaFromPreviousKg, weightUnit)
      : null;

  const deltaTone =
    weightSummary.deltaFromPreviousKg === null
      ? 'text-[#969B94]'
      : weightSummary.deltaFromPreviousKg > 0
        ? 'text-[#B7F36B]'
        : weightSummary.deltaFromPreviousKg < 0
          ? 'text-[#E07A5F]'
          : 'text-[#969B94]';

  const calorieProgressPct =
    calorieTarget && calorieTarget > 0
      ? Math.min(100, Math.round((totalCaloriesToday / calorieTarget) * 100))
      : 0;

  const remainingCalories =
    calorieTarget !== null ? calorieTarget - totalCaloriesToday : null;

  const greeting = getGreeting();
  const formattedDate = formatHeaderDate(todayKey);

  const shakeStatus: ShakeStatus = todayRecord?.shakeStatus ?? 'unset';
  const trainingStatus: TrainingStatus = todayRecord?.trainingStatus ?? 'unset';

  const handleMealSave = (meal: MealCategory, calories: number) => {
    setMealCalories(todayKey, meal, calories);
    const label = MEAL_CATEGORIES.find((m) => m.key === meal)?.label ?? meal;
    showToast(`${label} logged · ${calories.toLocaleString('en-US')} kcal`);
  };

  const handleMealDelete = (meal: MealCategory) => {
    setMealCalories(todayKey, meal, null);
    const label = MEAL_CATEGORIES.find((m) => m.key === meal)?.label ?? meal;
    showToast(`${label} entry removed`, 'info');
  };

  const handleWeightSave = (weightKg: number) => {
    setWeightEntry(todayKey, weightKg);
    showToast(`Weight saved · ${formatWeight(weightKg, weightUnit)}`);
  };

  const handleWeightDelete = () => {
    setWeightEntry(todayKey, null);
    showToast("Today's weight entry removed", 'info');
  };

  const handleShakeToggle = (next: ShakeStatus) => {
    const finalStatus = shakeStatus === next ? 'unset' : next;
    setShakeStatus(todayKey, finalStatus);
    if (finalStatus === 'completed') {
      showToast('Evening shake checked off');
    } else if (finalStatus === 'skipped') {
      showToast('Marked no shake today', 'info');
    } else {
      showToast('Shake check-in cleared', 'info');
    }
  };

  const handleTrainingSelect = (next: TrainingStatus) => {
    setTrainingStatus(todayKey, next);
    if (next === 'trained') {
      showToast('Training check-in saved');
    } else if (next === 'rest') {
      showToast('Rest day noted', 'info');
    } else {
      showToast('Training status cleared', 'info');
    }
  };

  const handleTargetSave = (target: number | null) => {
    updateProfile({ dailyCalorieTarget: target });
    showToast(
      target !== null
        ? `Daily target updated · ${target.toLocaleString('en-US')} kcal`
        : 'Daily calorie target cleared',
      target !== null ? 'success' : 'info'
    );
  };

  return (
    <div className="space-y-6">
      {/* A. Header */}
      <header className="flex items-start justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 md:hidden">
            <BrandMark className="h-6 w-6" />
            <span className="text-sm font-semibold tracking-tight text-[#F5F5F0]">
              BulkLog
            </span>
          </div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#969B94]">
            {greeting} · {formattedDate}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#F5F5F0] sm:text-[28px]">
            Let&apos;s make today count.
          </h1>
        </div>

        <Link
          href="/profile"
          aria-label="Open profile and settings"
          className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#2A2E2A] bg-[#181A18] px-3 py-2 text-xs font-medium text-[#F5F5F0] transition-colors hover:border-[#3A403A] hover:bg-[#202320]"
        >
          <Settings className="h-3.5 w-3.5 text-[#969B94]" />
          <span className="hidden sm:inline">Profile &amp; Goals</span>
        </Link>
      </header>

      {/* Lightweight Milestone Banner when real milestone reached */}
      {achievedMilestones.length > 0 ? (
        <Link
          href="/progress"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#B7F36B]/25 bg-[#B7F36B]/[0.07] px-4 py-2.5 transition-colors hover:bg-[#B7F36B]/[0.11]"
        >
          <div className="flex items-center gap-2.5 text-xs sm:text-sm">
            <Award className="h-4 w-4 shrink-0 text-[#B7F36B]" />
            <span className="font-medium text-[#F5F5F0]">
              Milestone reached:{' '}
              <span className="text-[#B7F36B]">
                {achievedMilestones[achievedMilestones.length - 1].title}
              </span>
            </span>
          </div>
          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#B7F36B]" />
        </Link>
      ) : null}

      {/* Main Responsive Grid */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Primary Column: Meals + Daily Calorie Summary */}
        <div className="space-y-5 lg:col-span-7">
          {/* C. Today's Meals */}
          <section
            aria-labelledby="todays-meals-heading"
            className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5"
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2
                  id="todays-meals-heading"
                  className="text-base font-semibold tracking-tight text-[#F5F5F0]"
                >
                  Today&apos;s Meals
                </h2>
                <p className="mt-0.5 text-xs text-[#969B94]">
                  Tap any meal to log an approximate calorie total.
                </p>
              </div>
              <span className="rounded-lg border border-[#2A2E2A] bg-[#202320] px-2.5 py-1 text-xs font-medium tabular-nums text-[#969B94]">
                {mealsLoggedCount}/4 logged
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {MEAL_CATEGORIES.map((meal) => {
                const Icon = MEAL_ICONS[meal.key];
                const loggedCalories = todayRecord?.meals[meal.key] ?? null;
                const isLogged = loggedCalories !== null;
                const mealBudget = mealBudgets ? mealBudgets[meal.key] : null;
                const recordedForBudget = loggedCalories ?? 0;
                const remainingForMeal =
                  mealBudget !== null ? mealBudget - recordedForBudget : null;
                const isOverBudget =
                  mealBudget !== null &&
                  isLogged &&
                  loggedCalories > mealBudget;
                const mealProgressPct =
                  mealBudget && mealBudget > 0
                    ? Math.min(
                        100,
                        Math.round((recordedForBudget / mealBudget) * 100)
                      )
                    : 0;

                return (
                  <button
                    key={meal.key}
                    type="button"
                    onClick={() => setActiveMealModal(meal.key)}
                    className={
                      isLogged
                        ? 'group flex flex-col justify-between rounded-xl border border-[#B7F36B]/25 bg-[#202320] p-4 text-left transition-colors hover:border-[#B7F36B]/45 hover:bg-[#242824] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B7F36B]/60'
                        : 'group flex flex-col justify-between rounded-xl border border-[#2A2E2A] bg-[#202320] p-4 text-left transition-colors hover:border-[#3A403A] hover:bg-[#262A26] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B7F36B]/60'
                    }
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={
                            isLogged
                              ? 'flex h-7 w-7 items-center justify-center rounded-lg bg-[#B7F36B]/15 text-[#B7F36B]'
                              : 'flex h-7 w-7 items-center justify-center rounded-lg bg-[#181A18] text-[#969B94]'
                          }
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <span className="text-sm font-medium text-[#F5F5F0]">
                          {meal.label}
                        </span>
                      </div>

                      {isLogged ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#B7F36B]/12 px-2 py-0.5 text-[11px] font-semibold text-[#B7F36B]">
                          Logged
                          <Check className="h-3 w-3" />
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#969B94] transition-colors group-hover:text-[#B7F36B]">
                          <Plus className="h-3.5 w-3.5" />
                          Add
                        </span>
                      )}
                    </div>

                    {mealBudget !== null ? (
                      <div className="mt-3.5 w-full space-y-2">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-lg font-semibold tabular-nums tracking-tight text-[#F5F5F0]">
                            <span
                              className={
                                isLogged ? 'text-[#F5F5F0]' : 'text-[#969B94]'
                              }
                            >
                              {recordedForBudget.toLocaleString('en-US')}
                            </span>{' '}
                            <span className="text-xs font-medium text-[#696E67]">
                              / {mealBudget.toLocaleString('en-US')} kcal
                            </span>
                          </span>

                          {isLogged ? (
                            <span className="inline-flex items-center gap-1 text-[11px] text-[#969B94] opacity-80 transition-opacity group-hover:text-[#F5F5F0] group-hover:opacity-100">
                              <Pencil className="h-3 w-3" />
                              Edit
                            </span>
                          ) : null}
                        </div>

                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#181A18]">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isOverBudget ? 'bg-[#E6B86A]' : 'bg-[#B7F36B]'
                            }`}
                            style={{ width: `${mealProgressPct}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between text-[11px]">
                          {remainingForMeal !== null && remainingForMeal > 0 ? (
                            <span className="tabular-nums text-[#969B94]">
                              {remainingForMeal.toLocaleString('en-US')} kcal remaining
                            </span>
                          ) : remainingForMeal === 0 ? (
                            <span className="font-medium text-[#B7F36B]">
                              Target reached
                            </span>
                          ) : remainingForMeal !== null ? (
                            <span className="font-medium tabular-nums text-[#E6B86A]">
                              {Math.abs(remainingForMeal).toLocaleString('en-US')} kcal above target
                            </span>
                          ) : null}
                        </div>
                      </div>
                    ) : (
                      <div className="mt-4 flex items-baseline justify-between">
                        {isLogged ? (
                          <>
                            <span className="text-xl font-semibold tabular-nums tracking-tight text-[#F5F5F0]">
                              {loggedCalories.toLocaleString('en-US')}{' '}
                              <span className="text-xs font-medium text-[#969B94]">
                                kcal
                              </span>
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs text-[#969B94] opacity-80 transition-opacity group-hover:text-[#F5F5F0] group-hover:opacity-100">
                              <Pencil className="h-3 w-3" />
                              Edit
                            </span>
                          </>
                        ) : (
                          <span className="text-sm text-[#696E67]">
                            Not logged
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* D. Daily Calorie Summary */}
          <section
            aria-labelledby="calorie-summary-heading"
            className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2
                  id="calorie-summary-heading"
                  className="text-xs font-medium uppercase tracking-wider text-[#969B94]"
                >
                  Daily Calorie Summary
                </h2>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-3xl font-semibold tabular-nums tracking-tight text-[#F5F5F0]">
                    {totalCaloriesToday.toLocaleString('en-US')}
                  </span>
                  <span className="text-sm font-medium text-[#969B94]">
                    kcal recorded
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setTargetModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A2E2A] bg-[#202320] px-3 py-1.5 text-xs font-medium text-[#F5F5F0] transition-colors hover:border-[#3A403A] hover:bg-[#262A26]"
              >
                <Target className="h-3.5 w-3.5 text-[#969B94]" />
                {calorieTarget !== null ? 'Edit target' : 'Set target'}
              </button>
            </div>

            {calorieTarget !== null ? (
              <div className="mt-4">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#101110]">
                  <div
                    className="h-full rounded-full bg-[#B7F36B] transition-all duration-300"
                    style={{ width: `${calorieProgressPct}%` }}
                  />
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="tabular-nums text-[#969B94]">
                    Target:{' '}
                    <strong className="font-medium text-[#F5F5F0]">
                      {formatCalories(calorieTarget)}
                    </strong>
                  </span>
                  {remainingCalories !== null && remainingCalories > 0 ? (
                    <span className="tabular-nums text-[#969B94]">
                      <strong className="font-medium text-[#F5F5F0]">
                        {remainingCalories.toLocaleString('en-US')} kcal
                      </strong>{' '}
                      remaining
                    </span>
                  ) : remainingCalories !== null ? (
                    <span className="font-medium tabular-nums text-[#B7F36B]">
                      Target reached
                      {remainingCalories < 0
                        ? ` (+${Math.abs(remainingCalories).toLocaleString('en-US')} kcal)`
                        : ''}
                    </span>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-[#2A2E2A] bg-[#202320]/40 px-4 py-3">
                <p className="text-xs text-[#969B94]">
                  No daily calorie target set yet. Keep it simple or add a target to track progress.
                </p>
                <button
                  type="button"
                  onClick={() => setTargetModalOpen(true)}
                  className="text-xs font-semibold text-[#B7F36B] hover:underline"
                >
                  + Set target
                </button>
              </div>
            )}
          </section>
        </div>

        {/* Right Secondary Column: Weight Card + Shake + Training */}
        <div className="space-y-5 lg:col-span-5">
          {/* B. Today's Weight Card */}
          <section
            aria-labelledby="todays-weight-heading"
            className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#202320] text-[#969B94]">
                  <Scale className="h-3.5 w-3.5" />
                </span>
                <h2
                  id="todays-weight-heading"
                  className="text-base font-semibold tracking-tight text-[#F5F5F0]"
                >
                  Bodyweight
                </h2>
              </div>

              {todayWeightKg !== null ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-[#B7F36B]/12 px-2 py-0.5 text-[11px] font-semibold text-[#B7F36B]">
                  Logged today
                </span>
              ) : latestWeight ? (
                <span className="text-xs text-[#969B94]">
                  Last: {formatShortDate(latestWeight.date)}
                </span>
              ) : null}
            </div>

            {latestWeight ? (
              <div className="mt-4">
                <div className="text-3xl font-semibold tabular-nums tracking-tight text-[#F5F5F0]">
                  {formatWeight(latestWeight.weightKg, weightUnit)}
                </div>

                {deltaDisplay && previousWeight ? (
                  <p className="mt-1.5 text-xs text-[#969B94]">
                    <span className={`font-semibold tabular-nums ${deltaTone}`}>
                      {deltaDisplay}
                    </span>{' '}
                    since previous entry ({formatWeight(previousWeight.weightKg, weightUnit)})
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs text-[#969B94]">
                    First weigh-in recorded. Log again tomorrow to track changes.
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-[#2A2E2A] bg-[#202320]/40 p-4">
                <p className="text-sm font-medium text-[#F5F5F0]">
                  No weight recorded yet.
                </p>
                <p className="mt-1 text-xs text-[#969B94]">
                  Morning weigh-ins help keep your trend clean and consistent.
                </p>
              </div>
            )}

            <div className="mt-4">
              <button
                type="button"
                onClick={() => setWeightModalOpen(true)}
                className={
                  todayWeightKg !== null
                    ? 'flex w-full items-center justify-center gap-2 rounded-xl border border-[#2A2E2A] bg-[#202320] px-4 py-2.5 text-sm font-medium text-[#F5F5F0] transition-colors hover:border-[#3A403A] hover:bg-[#262A26]'
                    : 'flex w-full items-center justify-center gap-2 rounded-xl bg-[#B7F36B] px-4 py-2.5 text-sm font-semibold text-[#101110] transition-colors hover:bg-[#C6F785]'
                }
              >
                {todayWeightKg !== null ? (
                  <>
                    <Pencil className="h-3.5 w-3.5" />
                    Edit Today&apos;s Weight
                  </>
                ) : (
                  <>+ Log Weight</>
                )}
              </button>
            </div>
          </section>

          {/* E. Evening Shake Reminder */}
          <section
            aria-labelledby="shake-reminder-heading"
            className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5"
          >
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#202320] text-[#969B94]">
                <CupSoda className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <h2
                  id="shake-reminder-heading"
                  className="text-sm font-semibold text-[#F5F5F0]"
                >
                  Evening shake?
                </h2>
                <p className="mt-0.5 text-xs text-[#969B94]">
                  Have you had your calorie shake today?
                </p>

                <div className="mt-3.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleShakeToggle('completed')}
                    className={
                      shakeStatus === 'completed'
                        ? 'inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#B7F36B]/40 bg-[#B7F36B]/15 px-3 py-2 text-xs font-semibold text-[#B7F36B] transition-colors'
                        : 'inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#2A2E2A] bg-[#202320] px-3 py-2 text-xs font-medium text-[#F5F5F0] transition-colors hover:bg-[#262A26]'
                    }
                  >
                    <Check className="h-3.5 w-3.5" />
                    Yes, done
                  </button>

                  <button
                    type="button"
                    onClick={() => handleShakeToggle('skipped')}
                    className={
                      shakeStatus === 'skipped'
                        ? 'inline-flex items-center justify-center rounded-xl border border-[#3A403A] bg-[#262A26] px-3 py-2 text-xs font-semibold text-[#F5F5F0] transition-colors'
                        : 'inline-flex items-center justify-center rounded-xl border border-[#2A2E2A] bg-[#202320] px-3 py-2 text-xs font-medium text-[#969B94] transition-colors hover:bg-[#262A26] hover:text-[#F5F5F0]'
                    }
                  >
                    Not today
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* F. Optional Training Check-in */}
          <section
            aria-labelledby="training-checkin-heading"
            className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5"
          >
            <div className="flex items-center gap-2">
              <Dumbbell className="h-4 w-4 text-[#969B94]" />
              <h2
                id="training-checkin-heading"
                className="text-sm font-semibold text-[#F5F5F0]"
              >
                Did you train today?
              </h2>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              {(
                [
                  { value: 'trained', label: 'Trained' },
                  { value: 'rest', label: 'Rest day' },
                  { value: 'unset', label: 'Not recorded' },
                ] as const
              ).map((option) => {
                const active = trainingStatus === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => handleTrainingSelect(option.value)}
                    className={
                      active && option.value === 'trained'
                        ? 'rounded-xl border border-[#B7F36B]/40 bg-[#B7F36B]/15 px-2.5 py-2 text-xs font-semibold text-[#B7F36B] transition-colors'
                        : active
                          ? 'rounded-xl border border-[#3A403A] bg-[#262A26] px-2.5 py-2 text-xs font-semibold text-[#F5F5F0] transition-colors'
                          : 'rounded-xl border border-[#2A2E2A] bg-[#202320] px-2.5 py-2 text-xs font-medium text-[#969B94] transition-colors hover:bg-[#262A26] hover:text-[#F5F5F0]'
                    }
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Compact Health Connect Fitness Activity */}
          <FitnessActivityCard />
        </div>
      </div>

      {/* Modals */}
      <MealModal
        open={activeMealModal !== null}
        onClose={() => setActiveMealModal(null)}
        meal={activeMealModal ?? 'breakfast'}
        dateKey={todayKey}
        isToday
        initialCalories={
          activeMealModal
            ? (todayRecord?.meals[activeMealModal] ?? null)
            : null
        }
        mealTarget={
          activeMealModal && mealBudgets
            ? mealBudgets[activeMealModal]
            : null
        }
        lastMealEntry={lastMealEntry}
        onSave={(calories) => {
          if (activeMealModal) handleMealSave(activeMealModal, calories);
        }}
        onDelete={() => {
          if (activeMealModal) handleMealDelete(activeMealModal);
        }}
      />

      <WeightModal
        open={weightModalOpen}
        onClose={() => setWeightModalOpen(false)}
        dateKey={todayKey}
        isToday
        unit={weightUnit}
        initialWeightKg={todayWeightKg}
        referenceWeightKg={latestWeight?.weightKg ?? data.profile.startingWeightKg}
        onSave={handleWeightSave}
        onDelete={todayWeightKg !== null ? handleWeightDelete : undefined}
      />

      <CalorieTargetModal
        open={targetModalOpen}
        onClose={() => setTargetModalOpen(false)}
        initialTarget={calorieTarget}
        onSave={handleTargetSave}
      />
    </div>
  );
}
