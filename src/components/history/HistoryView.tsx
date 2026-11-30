'use client';

import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  CupSoda,
  Dumbbell,
  Pencil,
  Plus,
  Scale,
  Trash2,
} from 'lucide-react';
import { MealModal } from '@/components/modals/MealModal';
import { WeightModal } from '@/components/modals/WeightModal';
import { ConfirmDialog } from '@/components/ui/Modal';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { useBulkLog } from '@/context/BulkLogContext';
import {
  calculateMealBudgets,
  getLastMealEntry,
  getMealTotalCalories,
  getWeightSummary,
  hasAnyMealLogged,
} from '@/lib/analytics';
import {
  formatFullDate,
  formatMonthYear,
  formatShortDate,
  getMonthCalendarGrid,
  parseLocalDateKey,
} from '@/lib/dates';
import { formatCalories, formatWeight } from '@/lib/units';
import {
  MEAL_CATEGORIES,
  type MealCategory,
  type ShakeStatus,
  type TrainingStatus,
} from '@/types/bulklog';

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function HistoryView() {
  const { isHydrated } = useBulkLog();
  if (!isHydrated) {
    return <PageSkeleton />;
  }
  return <HistoryViewContent />;
}

function HistoryViewContent() {
  const {
    data,
    todayKey,
    setMealCalories,
    setWeightEntry,
    setShakeStatus,
    setTrainingStatus,
    deleteDayRecord,
    showToast,
  } = useBulkLog();

  const initialDate = useMemo(() => parseLocalDateKey(todayKey), [todayKey]);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [viewYear, setViewYear] = useState<number>(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(initialDate.getMonth());

  const [mealModalCategory, setMealModalCategory] =
    useState<MealCategory | null>(null);
  const [weightModalOpen, setWeightModalOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const unit = data.profile.weightUnit;
  const weightSummary = useMemo(() => getWeightSummary(data), [data]);
  const mealBudgets = useMemo(
    () =>
      calculateMealBudgets(
        data.profile.dailyCalorieTarget,
        data.profile.mealCalorieSplit
      ),
    [data.profile.dailyCalorieTarget, data.profile.mealCalorieSplit]
  );
  const lastMealEntry = useMemo(
    () =>
      mealModalCategory
        ? getLastMealEntry(data.records, mealModalCategory, selectedDateKey)
        : null,
    [mealModalCategory, data.records, selectedDateKey]
  );

  const calendarCells = useMemo(
    () => getMonthCalendarGrid(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const recentLoggedDates = useMemo(() => {
    return Object.keys(data.records)
      .sort((a, b) => b.localeCompare(a))
      .slice(0, 10);
  }, [data.records]);

  const selectedRecord = data.records[selectedDateKey];
  const selectedTotalKcal = selectedRecord
    ? getMealTotalCalories(selectedRecord.meals)
    : 0;
  const selectedHasMeals = selectedRecord
    ? hasAnyMealLogged(selectedRecord.meals)
    : false;

  const isSelectedToday = selectedDateKey === todayKey;

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    const todayDate = parseLocalDateKey(todayKey);
    setViewYear(todayDate.getFullYear());
    setViewMonth(todayDate.getMonth());
    setSelectedDateKey(todayKey);
  };

  const handleSelectDate = (dateKey: string) => {
    setSelectedDateKey(dateKey);
    const parsed = parseLocalDateKey(dateKey);
    setViewYear(parsed.getFullYear());
    setViewMonth(parsed.getMonth());
  };

  const shakeStatus: ShakeStatus = selectedRecord?.shakeStatus ?? 'unset';
  const trainingStatus: TrainingStatus =
    selectedRecord?.trainingStatus ?? 'unset';

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-medium uppercase tracking-wider text-[#969B94]">
          Past &amp; Daily Records
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#F5F5F0] sm:text-[28px]">
          History
        </h1>
      </header>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Calendar + Recent Days */}
        <div className="space-y-5 lg:col-span-6">
          <section
            aria-label="Calendar navigation"
            className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5"
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#F5F5F0]">
                {formatMonthYear(viewYear, viewMonth)}
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleJumpToday}
                  className="rounded-lg border border-[#2A2E2A] bg-[#202320] px-2.5 py-1 text-xs font-medium text-[#F5F5F0] transition-colors hover:bg-[#262A26]"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="Previous month"
                  className="rounded-lg border border-[#2A2E2A] bg-[#202320] p-1.5 text-[#969B94] transition-colors hover:bg-[#262A26] hover:text-[#F5F5F0]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="Next month"
                  className="rounded-lg border border-[#2A2E2A] bg-[#202320] p-1.5 text-[#969B94] transition-colors hover:bg-[#262A26] hover:text-[#F5F5F0]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAY_LABELS.map((day) => (
                <div
                  key={day}
                  className="py-1.5 text-[11px] font-medium text-[#696E67]"
                >
                  {day}
                </div>
              ))}

              {calendarCells.map((cell) => {
                const rec = data.records[cell.dateKey];
                const hasMeals = rec ? hasAnyMealLogged(rec.meals) : false;
                const hasWeight = rec?.weightKg !== null && rec?.weightKg !== undefined;
                const isSelected = cell.dateKey === selectedDateKey;
                const isToday = cell.dateKey === todayKey;

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => handleSelectDate(cell.dateKey)}
                    className={
                      isSelected
                        ? 'relative flex h-11 flex-col items-center justify-center rounded-xl border border-[#B7F36B] bg-[#B7F36B]/12 text-xs font-semibold text-[#F5F5F0]'
                        : isToday
                          ? 'relative flex h-11 flex-col items-center justify-center rounded-xl border border-[#3A403A] bg-[#202320] text-xs font-semibold text-[#B7F36B] hover:bg-[#262A26]'
                          : cell.inCurrentMonth
                            ? 'relative flex h-11 flex-col items-center justify-center rounded-xl border border-transparent text-xs font-medium text-[#F5F5F0] transition-colors hover:bg-[#202320]'
                            : 'relative flex h-11 flex-col items-center justify-center rounded-xl border border-transparent text-xs text-[#696E67] transition-colors hover:bg-[#202320]/60'
                    }
                  >
                    <span className="tabular-nums">{cell.dayNumber}</span>
                    <div className="mt-0.5 flex h-1.5 items-center gap-1">
                      {hasMeals ? (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#B7F36B]" />
                      ) : null}
                      {hasWeight ? (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#F5F5F0]/75" />
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex items-center gap-4 border-t border-[#2A2E2A] pt-3 text-[11px] text-[#969B94]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#B7F36B]" />
                Meals logged
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#F5F5F0]/75" />
                Weight logged
              </span>
            </div>
          </section>

          {/* Recent Logged Days Timeline */}
          <section
            aria-labelledby="recent-days-heading"
            className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5"
          >
            <h2
              id="recent-days-heading"
              className="text-sm font-semibold text-[#F5F5F0]"
            >
              Recent Logged Days
            </h2>

            {recentLoggedDates.length > 0 ? (
              <div className="mt-3 space-y-2">
                {recentLoggedDates.map((dateKey) => {
                  const rec = data.records[dateKey];
                  const kcal = getMealTotalCalories(rec.meals);
                  const isActive = dateKey === selectedDateKey;
                  return (
                    <button
                      key={dateKey}
                      type="button"
                      onClick={() => handleSelectDate(dateKey)}
                      className={
                        isActive
                          ? 'flex w-full items-center justify-between rounded-xl border border-[#B7F36B]/40 bg-[#B7F36B]/10 px-3.5 py-2.5 text-left text-xs'
                          : 'flex w-full items-center justify-between rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-[#262A26]'
                      }
                    >
                      <span className="font-medium text-[#F5F5F0]">
                        {dateKey === todayKey
                          ? `Today · ${formatShortDate(dateKey)}`
                          : formatShortDate(dateKey)}
                      </span>
                      <div className="flex items-center gap-3 tabular-nums text-[#969B94]">
                        <span>{kcal > 0 ? formatCalories(kcal) : '—'}</span>
                        <span>
                          {rec.weightKg !== null
                            ? formatWeight(rec.weightKg, unit)
                            : '—'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-dashed border-[#2A2E2A] bg-[#202320]/40 px-3.5 py-4 text-xs text-[#969B94]">
                <CalendarIcon className="h-4 w-4 shrink-0 text-[#696E67]" />
                <span>
                  No previous records yet. Select any day on the calendar to view or log entries.
                </span>
              </div>
            )}
          </section>
        </div>

        {/* Right: Selected Day Inspector */}
        <div className="lg:col-span-6">
          <section
            aria-labelledby="selected-day-heading"
            className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#2A2E2A] pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2
                    id="selected-day-heading"
                    className="text-base font-semibold tracking-tight text-[#F5F5F0]"
                  >
                    {formatFullDate(selectedDateKey)}
                  </h2>
                  {isSelectedToday ? (
                    <span className="rounded-md bg-[#B7F36B]/15 px-2 py-0.5 text-[11px] font-semibold text-[#B7F36B]">
                      Today
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-[#969B94]">
                  {selectedRecord
                    ? 'Edit or remove any entry for this date.'
                    : 'No entries logged for this date yet.'}
                </p>
              </div>

              {selectedRecord ? (
                <button
                  type="button"
                  onClick={() => setDeleteConfirmOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A2E2A] bg-[#202320] px-3 py-1.5 text-xs font-medium text-[#E06C65] transition-colors hover:border-[#E06C65]/40 hover:bg-[#E06C65]/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete day
                </button>
              ) : null}
            </div>

            {/* Day Summary Strip */}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[#2A2E2A] bg-[#202320] p-3.5">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#969B94]">
                  Total Calories
                </span>
                <p className="mt-1 text-xl font-semibold tabular-nums text-[#F5F5F0]">
                  {selectedHasMeals ? formatCalories(selectedTotalKcal) : '—'}
                </p>
              </div>

              <div className="rounded-xl border border-[#2A2E2A] bg-[#202320] p-3.5">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#969B94]">
                  Bodyweight
                </span>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <p className="text-xl font-semibold tabular-nums text-[#F5F5F0]">
                    {selectedRecord?.weightKg !== null &&
                    selectedRecord?.weightKg !== undefined
                      ? formatWeight(selectedRecord.weightKg, unit)
                      : '—'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setWeightModalOpen(true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#262A26] px-2.5 py-1 text-xs font-medium text-[#B7F36B] transition-colors hover:bg-[#303530]"
                  >
                    <Scale className="h-3 w-3" />
                    {selectedRecord?.weightKg !== null &&
                    selectedRecord?.weightKg !== undefined
                      ? 'Edit'
                      : 'Log'}
                  </button>
                </div>
              </div>
            </div>

            {/* Meals list */}
            <div className="mt-5">
              <h3 className="mb-2.5 text-xs font-medium uppercase tracking-wider text-[#969B94]">
                Meals
              </h3>
              <div className="space-y-2">
                {MEAL_CATEGORIES.map((meal) => {
                  const kcal = selectedRecord?.meals[meal.key] ?? null;
                  const isLogged = kcal !== null;
                  return (
                    <div
                      key={meal.key}
                      className="flex items-center justify-between rounded-xl border border-[#2A2E2A] bg-[#202320] px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-medium text-[#F5F5F0]">
                          {meal.label}
                        </p>
                        <p className="text-xs tabular-nums text-[#969B94]">
                          {isLogged ? formatCalories(kcal) : 'Not logged'}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {isLogged ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setMealModalCategory(meal.key)}
                              aria-label={`Edit ${meal.label}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#2A2E2A] bg-[#181A18] px-2.5 py-1.5 text-xs font-medium text-[#F5F5F0] transition-colors hover:bg-[#262A26]"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setMealCalories(selectedDateKey, meal.key, null);
                                showToast(`${meal.label} entry deleted`, 'info');
                              }}
                              aria-label={`Delete ${meal.label}`}
                              className="rounded-lg border border-[#2A2E2A] bg-[#181A18] p-1.5 text-[#969B94] transition-colors hover:border-[#E06C65]/40 hover:text-[#E06C65]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setMealModalCategory(meal.key)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#2A2E2A] bg-[#181A18] px-2.5 py-1.5 text-xs font-medium text-[#B7F36B] transition-colors hover:bg-[#262A26]"
                          >
                            <Plus className="h-3 w-3" />
                            Add
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Check-ins */}
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#2A2E2A] bg-[#202320] p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#969B94]">
                  <CupSoda className="h-3.5 w-3.5" />
                  <span>Evening shake</span>
                </div>
                <div className="mt-2.5 flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const next =
                        shakeStatus === 'completed' ? 'unset' : 'completed';
                      setShakeStatus(selectedDateKey, next);
                      showToast(
                        next === 'completed'
                          ? 'Shake marked done'
                          : 'Shake status cleared',
                        next === 'completed' ? 'success' : 'info'
                      );
                    }}
                    className={
                      shakeStatus === 'completed'
                        ? 'inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-[#B7F36B]/40 bg-[#B7F36B]/15 py-1.5 text-xs font-semibold text-[#B7F36B]'
                        : 'inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-[#2A2E2A] bg-[#181A18] py-1.5 text-xs text-[#969B94] hover:text-[#F5F5F0]'
                    }
                  >
                    <Check className="h-3 w-3" />
                    Done
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next =
                        shakeStatus === 'skipped' ? 'unset' : 'skipped';
                      setShakeStatus(selectedDateKey, next);
                      showToast(
                        next === 'skipped'
                          ? 'Marked no shake'
                          : 'Shake status cleared',
                        'info'
                      );
                    }}
                    className={
                      shakeStatus === 'skipped'
                        ? 'flex-1 rounded-lg border border-[#3A403A] bg-[#262A26] py-1.5 text-xs font-semibold text-[#F5F5F0]'
                        : 'flex-1 rounded-lg border border-[#2A2E2A] bg-[#181A18] py-1.5 text-xs text-[#969B94] hover:text-[#F5F5F0]'
                    }
                  >
                    Not today
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-[#2A2E2A] bg-[#202320] p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#969B94]">
                  <Dumbbell className="h-3.5 w-3.5" />
                  <span>Training</span>
                </div>
                <div className="mt-2.5 grid grid-cols-3 gap-1">
                  {(
                    [
                      { value: 'trained', label: 'Trained' },
                      { value: 'rest', label: 'Rest' },
                      { value: 'unset', label: 'None' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setTrainingStatus(selectedDateKey, opt.value);
                        showToast('Training check-in updated', 'info');
                      }}
                      className={
                        trainingStatus === opt.value && opt.value === 'trained'
                          ? 'rounded-lg border border-[#B7F36B]/40 bg-[#B7F36B]/15 py-1.5 text-[11px] font-semibold text-[#B7F36B]'
                          : trainingStatus === opt.value
                            ? 'rounded-lg border border-[#3A403A] bg-[#262A26] py-1.5 text-[11px] font-semibold text-[#F5F5F0]'
                            : 'rounded-lg border border-[#2A2E2A] bg-[#181A18] py-1.5 text-[11px] text-[#969B94] hover:text-[#F5F5F0]'
                      }
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Modals */}
      <MealModal
        open={mealModalCategory !== null}
        onClose={() => setMealModalCategory(null)}
        meal={mealModalCategory ?? 'breakfast'}
        dateKey={selectedDateKey}
        isToday={isSelectedToday}
        initialCalories={
          mealModalCategory
            ? (selectedRecord?.meals[mealModalCategory] ?? null)
            : null
        }
        mealTarget={
          mealModalCategory && mealBudgets
            ? mealBudgets[mealModalCategory]
            : null
        }
        lastMealEntry={lastMealEntry}
        onSave={(calories) => {
          if (!mealModalCategory) return;
          setMealCalories(selectedDateKey, mealModalCategory, calories);
          const label =
            MEAL_CATEGORIES.find((m) => m.key === mealModalCategory)?.label ??
            mealModalCategory;
          showToast(
            `${label} saved for ${formatShortDate(selectedDateKey)} · ${calories.toLocaleString('en-US')} kcal`
          );
        }}
        onDelete={() => {
          if (!mealModalCategory) return;
          setMealCalories(selectedDateKey, mealModalCategory, null);
          showToast('Meal entry deleted', 'info');
        }}
      />

      <WeightModal
        open={weightModalOpen}
        onClose={() => setWeightModalOpen(false)}
        dateKey={selectedDateKey}
        isToday={isSelectedToday}
        unit={unit}
        initialWeightKg={selectedRecord?.weightKg ?? null}
        referenceWeightKg={
          weightSummary.latestEntry?.weightKg ?? data.profile.startingWeightKg
        }
        onSave={(kg) => {
          setWeightEntry(selectedDateKey, kg);
          showToast(
            `Weight saved for ${formatShortDate(selectedDateKey)} · ${formatWeight(kg, unit)}`
          );
        }}
        onDelete={
          selectedRecord?.weightKg !== null &&
          selectedRecord?.weightKg !== undefined
            ? () => {
                setWeightEntry(selectedDateKey, null);
                showToast('Weight entry deleted', 'info');
              }
            : undefined
        }
      />

      <ConfirmDialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={() => {
          deleteDayRecord(selectedDateKey);
          showToast(`Deleted all entries for ${formatShortDate(selectedDateKey)}`, 'info');
        }}
        title="Delete day record?"
        description={`This will permanently remove all meal calories, weight, and check-ins logged for ${formatFullDate(selectedDateKey)}.`}
        confirmLabel="Delete record"
        destructive
      />
    </div>
  );
}
