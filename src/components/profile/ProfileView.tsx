'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  FileSpreadsheet,
  Info,
  Minus,
  PieChart,
  Plus,
  RotateCcw,
  Ruler,
  Scale,
  Target,
  Trash2,
  Upload,
} from 'lucide-react';
import { FitnessConnectionsSection } from '@/components/profile/FitnessConnectionsSection';
import { ConfirmDialog } from '@/components/ui/Modal';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { useBulkLog } from '@/context/BulkLogContext';
import {
  calculateMealBudgets,
  getWeightSummary,
  isValidMealCalorieSplit,
} from '@/lib/analytics';
import { formatShortDate } from '@/lib/dates';
import {
  exportAsCSV,
  exportAsJSON,
  validateImportPayload,
} from '@/lib/storage';
import {
  cmToFtIn,
  displayValueToKg,
  formatWeight,
  ftInToCm,
  getWeightInputBounds,
  kgToDisplayValue,
} from '@/lib/units';
import {
  type BulkLogData,
  DEFAULT_MEAL_CALORIE_SPLIT,
  type HeightUnit,
  MEAL_CATEGORIES,
  type MealCalorieSplit,
  type MealCategory,
  type WeightUnit,
} from '@/types/bulklog';

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function BodyStatsForm({
  heightCm,
  heightUnit,
  weightUnit,
  startingWeightKg,
  targetWeightKg,
  latestWeight,
  onSave,
}: {
  heightCm: number | null;
  heightUnit: HeightUnit;
  weightUnit: WeightUnit;
  startingWeightKg: number | null;
  targetWeightKg: number | null;
  latestWeight: { date: string; weightKg: number } | null;
  onSave: (updates: {
    heightCm: number | null;
    startingWeightKg: number | null;
    targetWeightKg: number | null;
  }) => void;
}) {
  const ftIn = heightCm !== null ? cmToFtIn(heightCm) : null;
  const bounds = getWeightInputBounds(weightUnit);

  const [cmInput, setCmInput] = useState(
    heightCm !== null ? String(Math.round(heightCm)) : ''
  );
  const [ftInput, setFtInput] = useState(ftIn ? String(ftIn.feet) : '');
  const [inInput, setInInput] = useState(ftIn ? String(ftIn.inches) : '');

  const [startInput, setStartInput] = useState(
    startingWeightKg !== null
      ? kgToDisplayValue(startingWeightKg, weightUnit).toFixed(1)
      : ''
  );
  const [targetInput, setTargetInput] = useState(
    targetWeightKg !== null
      ? kgToDisplayValue(targetWeightKg, weightUnit).toFixed(1)
      : ''
  );
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    let nextHeightCm: number | null = null;
    if (heightUnit === 'cm') {
      if (cmInput.trim()) {
        const cm = Number(cmInput.trim());
        if (!Number.isFinite(cm) || cm < 90 || cm > 250) {
          setError('Height must be between 90 and 250 cm.');
          return;
        }
        nextHeightCm = Math.round(cm);
      }
    } else if (ftInput.trim() || inInput.trim()) {
      const ft = Number(ftInput.trim() || '0');
      const inches = Number(inInput.trim() || '0');
      if (
        !Number.isFinite(ft) ||
        !Number.isFinite(inches) ||
        ft < 3 ||
        ft > 8 ||
        inches < 0 ||
        inches >= 12
      ) {
        setError('Enter a valid height in feet (3–8) and inches (0–11).');
        return;
      }
      nextHeightCm = ftInToCm(ft, inches);
    }

    let nextStartKg: number | null = null;
    if (startInput.trim()) {
      const val = Number(startInput.trim());
      if (!Number.isFinite(val) || val < bounds.min || val > bounds.max) {
        setError(
          `Starting weight must be between ${bounds.min} and ${bounds.max} ${weightUnit}.`
        );
        return;
      }
      nextStartKg = displayValueToKg(val, weightUnit);
    }

    let nextTargetKg: number | null = null;
    if (targetInput.trim()) {
      const val = Number(targetInput.trim());
      if (!Number.isFinite(val) || val < bounds.min || val > bounds.max) {
        setError(
          `Target weight must be between ${bounds.min} and ${bounds.max} ${weightUnit}.`
        );
        return;
      }
      nextTargetKg = displayValueToKg(val, weightUnit);
    }

    onSave({
      heightCm: nextHeightCm,
      startingWeightKg: nextStartKg,
      targetWeightKg: nextTargetKg,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        {heightUnit === 'cm' ? (
          <div>
            <label
              htmlFor="profile-height-cm"
              className="mb-1.5 block text-xs font-medium text-[#969B94]"
            >
              Height (cm)
            </label>
            <div className="relative flex items-center">
              <input
                id="profile-height-cm"
                type="number"
                inputMode="numeric"
                value={cmInput}
                onChange={(e) => setCmInput(e.target.value)}
                placeholder="176"
                className="w-full rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-2.5 pr-12 text-sm tabular-nums text-[#F5F5F0] placeholder:text-[#696E67] focus:border-[#B7F36B] focus:outline-none"
              />
              <span className="pointer-events-none absolute right-3.5 text-xs text-[#969B94]">
                cm
              </span>
            </div>
          </div>
        ) : (
          <div>
            <span className="mb-1.5 block text-xs font-medium text-[#969B94]">
              Height (ft / in)
            </span>
            <div className="grid grid-cols-2 gap-2">
              <div className="relative flex items-center">
                <input
                  aria-label="Height feet"
                  type="number"
                  inputMode="numeric"
                  value={ftInput}
                  onChange={(e) => setFtInput(e.target.value)}
                  placeholder="5"
                  className="w-full rounded-xl border border-[#2A2E2A] bg-[#202320] px-3 py-2.5 pr-9 text-sm tabular-nums text-[#F5F5F0] placeholder:text-[#696E67] focus:border-[#B7F36B] focus:outline-none"
                />
                <span className="pointer-events-none absolute right-3 text-xs text-[#969B94]">
                  ft
                </span>
              </div>
              <div className="relative flex items-center">
                <input
                  aria-label="Height inches"
                  type="number"
                  inputMode="numeric"
                  value={inInput}
                  onChange={(e) => setInInput(e.target.value)}
                  placeholder="9"
                  className="w-full rounded-xl border border-[#2A2E2A] bg-[#202320] px-3 py-2.5 pr-9 text-sm tabular-nums text-[#F5F5F0] placeholder:text-[#696E67] focus:border-[#B7F36B] focus:outline-none"
                />
                <span className="pointer-events-none absolute right-3 text-xs text-[#969B94]">
                  in
                </span>
              </div>
            </div>
          </div>
        )}

        <div>
          <span className="mb-1.5 block text-xs font-medium text-[#969B94]">
            Current weight (auto from latest entry)
          </span>
          <div className="flex h-[42px] items-center justify-between rounded-xl border border-[#2A2E2A] bg-[#141614] px-3.5 text-sm">
            <span className="font-semibold tabular-nums text-[#F5F5F0]">
              {latestWeight
                ? formatWeight(latestWeight.weightKg, weightUnit)
                : 'Not recorded yet'}
            </span>
            {latestWeight ? (
              <span className="text-[11px] text-[#969B94]">
                {formatShortDate(latestWeight.date)}
              </span>
            ) : null}
          </div>
        </div>

        <div>
          <label
            htmlFor="profile-start-weight"
            className="mb-1.5 block text-xs font-medium text-[#969B94]"
          >
            Starting weight ({weightUnit})
          </label>
          <div className="relative flex items-center">
            <input
              id="profile-start-weight"
              type="number"
              inputMode="decimal"
              step="0.1"
              value={startInput}
              onChange={(e) => setStartInput(e.target.value)}
              placeholder={bounds.placeholder}
              className="w-full rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-2.5 pr-11 text-sm tabular-nums text-[#F5F5F0] placeholder:text-[#696E67] focus:border-[#B7F36B] focus:outline-none"
            />
            <span className="pointer-events-none absolute right-3.5 text-xs text-[#969B94]">
              {weightUnit}
            </span>
          </div>
        </div>

        <div>
          <label
            htmlFor="profile-target-weight"
            className="mb-1.5 block text-xs font-medium text-[#969B94]"
          >
            Target weight ({weightUnit})
          </label>
          <div className="relative flex items-center">
            <input
              id="profile-target-weight"
              type="number"
              inputMode="decimal"
              step="0.1"
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              placeholder={weightUnit === 'kg' ? '64.0' : '141.0'}
              className="w-full rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-2.5 pr-11 text-sm tabular-nums text-[#F5F5F0] placeholder:text-[#696E67] focus:border-[#B7F36B] focus:outline-none"
            />
            <span className="pointer-events-none absolute right-3.5 text-xs text-[#969B94]">
              {weightUnit}
            </span>
          </div>
        </div>
      </div>

      {error ? (
        <p className="text-xs font-medium text-[#E06C65]">{error}</p>
      ) : null}

      <div className="flex justify-end">
        <button
          type="submit"
          className="rounded-xl bg-[#B7F36B] px-4 py-2 text-xs font-semibold text-[#101110] transition-colors hover:bg-[#C6F785]"
        >
          Save Body Stats
        </button>
      </div>
    </form>
  );
}

function BulkingGoalsForm({
  dailyCalorieTarget,
  preferredGainRatePct,
  referenceWeightKg,
  weightUnit,
  onSave,
}: {
  dailyCalorieTarget: number | null;
  preferredGainRatePct: number;
  referenceWeightKg: number | null;
  weightUnit: WeightUnit;
  onSave: (updates: {
    dailyCalorieTarget: number | null;
    preferredGainRatePct: number;
  }) => void;
}) {
  const [calorieInput, setCalorieInput] = useState(
    dailyCalorieTarget !== null ? String(dailyCalorieTarget) : ''
  );
  const [rateInput, setRateInput] = useState(String(preferredGainRatePct));
  const [error, setError] = useState<string | null>(null);

  const parsedRate = Number(rateInput);
  const validRate =
    Number.isFinite(parsedRate) && parsedRate > 0 && parsedRate <= 3
      ? parsedRate
      : null;

  const estimatedWeeklyKg =
    referenceWeightKg !== null && validRate !== null
      ? (referenceWeightKg * validRate) / 100
      : null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    let nextCalories: number | null = null;
    if (calorieInput.trim()) {
      const kcal = Number(calorieInput.trim());
      if (!Number.isFinite(kcal) || kcal < 800 || kcal > 10000) {
        setError('Daily calorie target must be between 800 and 10,000 kcal.');
        return;
      }
      nextCalories = Math.round(kcal);
    }

    const rate = Number(rateInput.trim());
    if (!Number.isFinite(rate) || rate < 0.05 || rate > 3) {
      setError('Weekly gain rate must be between 0.05% and 3.0%.');
      return;
    }

    onSave({
      dailyCalorieTarget: nextCalories,
      preferredGainRatePct: Math.round(rate * 100) / 100,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="goals-calorie-target"
            className="mb-1.5 block text-xs font-medium text-[#969B94]"
          >
            Daily calorie target (optional)
          </label>
          <div className="relative flex items-center">
            <input
              id="goals-calorie-target"
              type="number"
              inputMode="numeric"
              step={50}
              value={calorieInput}
              onChange={(e) => setCalorieInput(e.target.value)}
              placeholder="Unset"
              className="w-full rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-2.5 pr-14 text-sm tabular-nums text-[#F5F5F0] placeholder:text-[#696E67] focus:border-[#B7F36B] focus:outline-none"
            />
            <span className="pointer-events-none absolute right-3.5 text-xs text-[#969B94]">
              kcal
            </span>
          </div>
        </div>

        <div>
          <label
            htmlFor="goals-gain-rate"
            className="mb-1.5 block text-xs font-medium text-[#969B94]"
          >
            Preferred weekly gain rate (% of bodyweight)
          </label>
          <div className="relative flex items-center">
            <input
              id="goals-gain-rate"
              type="number"
              inputMode="decimal"
              step="0.05"
              value={rateInput}
              onChange={(e) => setRateInput(e.target.value)}
              className="w-full rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-2.5 pr-16 text-sm tabular-nums text-[#F5F5F0] placeholder:text-[#696E67] focus:border-[#B7F36B] focus:outline-none"
            />
            <span className="pointer-events-none absolute right-3.5 text-xs text-[#969B94]">
              % / wk
            </span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[0.25, 0.5, 0.75, 1.0].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setRateInput(String(preset))}
                className={
                  Number(rateInput) === preset
                    ? 'rounded-lg border border-[#B7F36B]/40 bg-[#B7F36B]/15 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-[#B7F36B]'
                    : 'rounded-lg border border-[#2A2E2A] bg-[#202320] px-2.5 py-1 text-[11px] font-medium tabular-nums text-[#969B94] hover:text-[#F5F5F0]'
                }
              >
                {preset}%
              </button>
            ))}
          </div>
        </div>
      </div>

      {estimatedWeeklyKg !== null ? (
        <p className="text-xs text-[#969B94]">
          At your current reference weight (
          <strong className="text-[#F5F5F0]">
            {formatWeight(referenceWeightKg, weightUnit)}
          </strong>
          ), {validRate}%/week equals roughly{' '}
          <strong className="text-[#B7F36B]">
            +{kgToDisplayValue(estimatedWeeklyKg, weightUnit).toFixed(2)}{' '}
            {weightUnit}/week
          </strong>
          .
        </p>
      ) : null}

      <div className="flex items-start gap-2 rounded-xl border border-[#2A2E2A] bg-[#101110]/60 px-3.5 py-2.5 text-xs leading-relaxed text-[#969B94]">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#969B94]" />
        <span>
          0.5% of bodyweight per week is an optional pacing reference inspired by steady-bulking approaches. It is a general guide — not a guaranteed muscle-growth rate or universal recommendation.
        </span>
      </div>

      {error ? (
        <p className="text-xs font-medium text-[#E06C65]">{error}</p>
      ) : null}

      <div className="flex justify-end">
        <button
          type="submit"
          className="rounded-xl bg-[#B7F36B] px-4 py-2 text-xs font-semibold text-[#101110] transition-colors hover:bg-[#C6F785]"
        >
          Save Goals
        </button>
      </div>
    </form>
  );
}

function MealDistributionForm({
  dailyCalorieTarget,
  initialSplit,
  onSave,
  onSetDailyTarget,
}: {
  dailyCalorieTarget: number | null;
  initialSplit: MealCalorieSplit;
  onSave: (split: MealCalorieSplit) => void;
  onSetDailyTarget: () => void;
}) {
  const [draft, setDraft] = useState<Record<MealCategory, string>>({
    breakfast: String(initialSplit.breakfast),
    lunch: String(initialSplit.lunch),
    snacks: String(initialSplit.snacks),
    dinner: String(initialSplit.dinner),
  });
  const [error, setError] = useState<string | null>(null);

  const parsedSplit: MealCalorieSplit = {
    breakfast: Number(draft.breakfast),
    lunch: Number(draft.lunch),
    snacks: Number(draft.snacks),
    dinner: Number(draft.dinner),
  };

  const hasValidIntegers = MEAL_CATEGORIES.every((cat) => {
    const raw = draft[cat.key].trim();
    if (raw === '') return false;
    const val = Number(raw);
    return Number.isInteger(val) && val >= 0 && val <= 100;
  });

  const totalPct = MEAL_CATEGORIES.reduce((sum, cat) => {
    const val = Number(draft[cat.key]);
    return sum + (Number.isFinite(val) ? val : 0);
  }, 0);

  const isBalanced = hasValidIntegers && isValidMealCalorieSplit(parsedSplit);

  const previewBudgets =
    dailyCalorieTarget !== null && dailyCalorieTarget > 0 && isBalanced
      ? calculateMealBudgets(dailyCalorieTarget, parsedSplit)
      : null;

  const handleAdjustStep = (key: MealCategory, delta: number) => {
    const current = Number(draft[key]);
    const base = Number.isFinite(current) ? Math.round(current) : 0;
    const next = Math.max(0, Math.min(100, base + delta));
    setDraft((prev) => ({ ...prev, [key]: String(next) }));
    if (error) setError(null);
  };

  const handleRestoreDefaults = () => {
    setDraft({
      breakfast: String(DEFAULT_MEAL_CALORIE_SPLIT.breakfast),
      lunch: String(DEFAULT_MEAL_CALORIE_SPLIT.lunch),
      snacks: String(DEFAULT_MEAL_CALORIE_SPLIT.snacks),
      dinner: String(DEFAULT_MEAL_CALORIE_SPLIT.dinner),
    });
    setError(null);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!hasValidIntegers) {
      setError('Enter whole percentages between 0 and 100 for every meal.');
      return;
    }
    if (!isValidMealCalorieSplit(parsedSplit)) {
      setError('Meal percentages must add up to exactly 100%.');
      return;
    }
    onSave(parsedSplit);
  };

  const diffFrom100 = 100 - Math.round(totalPct);

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
      {dailyCalorieTarget === null ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-[#2A2E2A] bg-[#202320]/40 px-4 py-3">
          <p className="text-xs text-[#969B94]">
            No daily calorie target configured yet. Set a daily target above to calculate individual meal budgets.
          </p>
          <button
            type="button"
            onClick={onSetDailyTarget}
            className="text-xs font-semibold text-[#B7F36B] hover:underline"
          >
            Set daily target
          </button>
        </div>
      ) : null}

      <div className="space-y-2.5">
        {MEAL_CATEGORIES.map((cat) => {
          const valNum = Number(draft[cat.key]);
          const validItem =
            draft[cat.key].trim() !== '' &&
            Number.isFinite(valNum) &&
            valNum >= 0 &&
            valNum <= 100;
          const fallbackCalories =
            dailyCalorieTarget !== null && validItem
              ? Math.round((dailyCalorieTarget * valNum) / 100)
              : null;
          const displayBudget = previewBudgets
            ? previewBudgets[cat.key]
            : fallbackCalories;

          return (
            <div
              key={cat.key}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2A2E2A] bg-[#202320] px-4 py-3"
            >
              <div className="min-w-[100px]">
                <label
                  htmlFor={`split-${cat.key}`}
                  className="text-sm font-medium text-[#F5F5F0]"
                >
                  {cat.label}
                </label>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center rounded-xl border border-[#2A2E2A] bg-[#181A18] p-0.5">
                  <button
                    type="button"
                    onClick={() => handleAdjustStep(cat.key, -5)}
                    aria-label={`Decrease ${cat.label} percentage by 5%`}
                    className="rounded-lg p-1.5 text-[#969B94] transition-colors hover:bg-[#262A26] hover:text-[#F5F5F0]"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <div className="relative flex items-center">
                    <input
                      id={`split-${cat.key}`}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={100}
                      step={1}
                      value={draft[cat.key]}
                      onChange={(e) => {
                        setDraft((prev) => ({
                          ...prev,
                          [cat.key]: e.target.value,
                        }));
                        if (error) setError(null);
                      }}
                      className="w-14 bg-transparent py-1 pr-4 text-center text-sm font-semibold tabular-nums text-[#F5F5F0] focus:outline-none"
                    />
                    <span className="pointer-events-none absolute right-1.5 text-xs text-[#969B94]">
                      %
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAdjustStep(cat.key, 5)}
                    aria-label={`Increase ${cat.label} percentage by 5%`}
                    className="rounded-lg p-1.5 text-[#969B94] transition-colors hover:bg-[#262A26] hover:text-[#F5F5F0]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <span className="min-w-[78px] text-right text-sm font-semibold tabular-nums text-[#F5F5F0]">
                  {displayBudget !== null
                    ? `${displayBudget.toLocaleString('en-US')} kcal`
                    : '— kcal'}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Total & Validation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2A2E2A] bg-[#101110]/70 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2">
          {isBalanced ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#B7F36B]" />
              <span className="font-semibold tabular-nums text-[#B7F36B]">
                Total: 100%
              </span>
            </>
          ) : (
            <span className="font-semibold tabular-nums text-[#E06C65]">
              Total: {Number.isFinite(totalPct) ? totalPct : '—'}%{' '}
              {hasValidIntegers && diffFrom100 !== 0
                ? diffFrom100 > 0
                  ? `(${diffFrom100}% remaining to reach 100%)`
                  : `(${Math.abs(diffFrom100)}% over 100%)`
                : '(must equal 100%)'}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleRestoreDefaults}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#969B94] transition-colors hover:text-[#F5F5F0]"
        >
          <RotateCcw className="h-3 w-3" />
          Restore default (25/30/15/30)
        </button>
      </div>

      <p className="text-[11px] text-[#969B94]">
        Updating this distribution recalculates meal targets without changing any previously logged calorie records.
      </p>

      {error ? (
        <p className="text-xs font-medium text-[#E06C65]">{error}</p>
      ) : null}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={!isBalanced}
          className={
            isBalanced
              ? 'rounded-xl bg-[#B7F36B] px-4 py-2 text-xs font-semibold text-[#101110] transition-colors hover:bg-[#C6F785]'
              : 'cursor-not-allowed rounded-xl border border-[#2A2E2A] bg-[#202320] px-4 py-2 text-xs font-semibold text-[#696E67]'
          }
        >
          Save Distribution
        </button>
      </div>
    </form>
  );
}

export function ProfileView() {
  const { isHydrated } = useBulkLog();
  if (!isHydrated) {
    return <PageSkeleton />;
  }
  return <ProfileViewContent />;
}

function ProfileViewContent() {
  const {
    data,
    todayKey,
    updateProfile,
    importData,
    resetAllData,
    showToast,
  } = useBulkLog();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [pendingImport, setPendingImport] = useState<{
    data: BulkLogData;
    recordCount: number;
  } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const weightSummary = useMemo(() => getWeightSummary(data), [data]);
  const weightUnit = data.profile.weightUnit;
  const heightUnit = data.profile.heightUnit;

  const referenceWeightKg =
    weightSummary.latestEntry?.weightKg ?? data.profile.startingWeightKg;

  const handleExportJSON = () => {
    const json = exportAsJSON(data);
    triggerDownload(
      `bulklog-backup-${todayKey}.json`,
      json,
      'application/json'
    );
    showToast('JSON backup exported');
  };

  const handleExportCSV = () => {
    const csv = exportAsCSV(data);
    triggerDownload(
      `bulklog-records-${todayKey}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
    showToast('CSV records exported');
  };

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    setImportError(null);
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const result = validateImportPayload(text);
      if (!result.ok) {
        setImportError(result.error);
        showToast(result.error, 'error');
        return;
      }
      setPendingImport({
        data: result.data,
        recordCount: result.recordCount,
      });
    } catch {
      setImportError('Could not read the selected file.');
      showToast('Failed to read backup file', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-medium uppercase tracking-wider text-[#969B94]">
          Personal Info &amp; Preferences
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#F5F5F0] sm:text-[28px]">
          Profile
        </h1>
      </header>

      {/* C. Units — placed clearly accessible so toggling updates display values cleanly */}
      <section
        aria-labelledby="units-heading"
        className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5 sm:p-6"
      >
        <div className="flex items-center gap-2">
          <Ruler className="h-4 w-4 text-[#B7F36B]" />
          <h2
            id="units-heading"
            className="text-base font-semibold tracking-tight text-[#F5F5F0]"
          >
            Units
          </h2>
        </div>
        <p className="mt-0.5 text-xs text-[#969B94]">
          Changing units converts displayed numbers without altering underlying stored measurements.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <span className="mb-2 block text-xs font-medium text-[#969B94]">
              Weight unit
            </span>
            <div className="grid grid-cols-2 rounded-xl border border-[#2A2E2A] bg-[#101110] p-1">
              <button
                type="button"
                onClick={() => {
                  updateProfile({ weightUnit: 'kg' });
                  showToast('Switched weight unit to kg', 'info');
                }}
                className={
                  weightUnit === 'kg'
                    ? 'rounded-lg bg-[#202320] py-2 text-xs font-semibold text-[#B7F36B]'
                    : 'rounded-lg py-2 text-xs font-medium text-[#969B94] hover:text-[#F5F5F0]'
                }
              >
                Kilograms (kg)
              </button>
              <button
                type="button"
                onClick={() => {
                  updateProfile({ weightUnit: 'lb' });
                  showToast('Switched weight unit to lb', 'info');
                }}
                className={
                  weightUnit === 'lb'
                    ? 'rounded-lg bg-[#202320] py-2 text-xs font-semibold text-[#B7F36B]'
                    : 'rounded-lg py-2 text-xs font-medium text-[#969B94] hover:text-[#F5F5F0]'
                }
              >
                Pounds (lb)
              </button>
            </div>
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-[#969B94]">
              Height unit
            </span>
            <div className="grid grid-cols-2 rounded-xl border border-[#2A2E2A] bg-[#101110] p-1">
              <button
                type="button"
                onClick={() => {
                  updateProfile({ heightUnit: 'cm' });
                  showToast('Switched height unit to cm', 'info');
                }}
                className={
                  heightUnit === 'cm'
                    ? 'rounded-lg bg-[#202320] py-2 text-xs font-semibold text-[#B7F36B]'
                    : 'rounded-lg py-2 text-xs font-medium text-[#969B94] hover:text-[#F5F5F0]'
                }
              >
                Centimetres (cm)
              </button>
              <button
                type="button"
                onClick={() => {
                  updateProfile({ heightUnit: 'ft' });
                  showToast('Switched height unit to ft / in', 'info');
                }}
                className={
                  heightUnit === 'ft'
                    ? 'rounded-lg bg-[#202320] py-2 text-xs font-semibold text-[#B7F36B]'
                    : 'rounded-lg py-2 text-xs font-medium text-[#969B94] hover:text-[#F5F5F0]'
                }
              >
                Feet &amp; inches
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* A. Body Stats */}
      <section
        aria-labelledby="body-stats-heading"
        className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5 sm:p-6"
      >
        <div className="flex items-center gap-2">
          <Scale className="h-4 w-4 text-[#B7F36B]" />
          <h2
            id="body-stats-heading"
            className="text-base font-semibold tracking-tight text-[#F5F5F0]"
          >
            Body Stats
          </h2>
        </div>
        <p className="mt-0.5 text-xs text-[#969B94]">
          Keep baseline measurements here so daily meal logging stays effortless.
        </p>

        <BodyStatsForm
          key={`${weightUnit}-${heightUnit}-${data.profile.heightCm ?? 'n'}-${data.profile.startingWeightKg ?? 'n'}-${data.profile.targetWeightKg ?? 'n'}`}
          heightCm={data.profile.heightCm}
          heightUnit={heightUnit}
          weightUnit={weightUnit}
          startingWeightKg={data.profile.startingWeightKg}
          targetWeightKg={data.profile.targetWeightKg}
          latestWeight={weightSummary.latestEntry}
          onSave={(updates) => {
            updateProfile(updates);
            showToast('Body stats saved');
          }}
        />
      </section>

      {/* B. Bulking Goals */}
      <section
        aria-labelledby="bulking-goals-heading"
        className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5 sm:p-6"
      >
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-[#B7F36B]" />
          <h2
            id="bulking-goals-heading"
            className="text-base font-semibold tracking-tight text-[#F5F5F0]"
          >
            Bulking Goals
          </h2>
        </div>

        <BulkingGoalsForm
          key={`goals-${weightUnit}-${data.profile.dailyCalorieTarget ?? 'n'}-${data.profile.preferredGainRatePct}`}
          dailyCalorieTarget={data.profile.dailyCalorieTarget}
          preferredGainRatePct={data.profile.preferredGainRatePct}
          referenceWeightKg={referenceWeightKg}
          weightUnit={weightUnit}
          onSave={(updates) => {
            updateProfile(updates);
            showToast('Bulking goals saved');
          }}
        />
      </section>

      {/* Meal Calorie Distribution */}
      <section
        aria-labelledby="meal-distribution-heading"
        className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5 sm:p-6"
      >
        <div className="flex items-center gap-2">
          <PieChart className="h-4 w-4 text-[#B7F36B]" />
          <h2
            id="meal-distribution-heading"
            className="text-base font-semibold tracking-tight text-[#F5F5F0]"
          >
            Meal Calorie Distribution
          </h2>
        </div>
        <p className="mt-0.5 text-xs text-[#969B94]">
          Choose how your daily calorie target is divided between meals.
        </p>

        <MealDistributionForm
          key={`split-${data.profile.mealCalorieSplit.breakfast}-${data.profile.mealCalorieSplit.lunch}-${data.profile.mealCalorieSplit.snacks}-${data.profile.mealCalorieSplit.dinner}`}
          dailyCalorieTarget={data.profile.dailyCalorieTarget}
          initialSplit={data.profile.mealCalorieSplit}
          onSave={(mealCalorieSplit) => {
            updateProfile({ mealCalorieSplit });
            showToast('Meal calorie distribution saved');
          }}
          onSetDailyTarget={() => {
            const el = document.getElementById('goals-calorie-target');
            el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el?.focus();
          }}
        />
      </section>

      {/* Fitness Connections (Android Health Connect & Cloud Sync) */}
      <FitnessConnectionsSection />

      {/* D. Data Management */}
      <section
        aria-labelledby="data-mgmt-heading"
        className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5 sm:p-6"
      >
        <h2
          id="data-mgmt-heading"
          className="text-base font-semibold tracking-tight text-[#F5F5F0]"
        >
          Data Management
        </h2>
        <p className="mt-0.5 text-xs text-[#969B94]">
          All logs are stored locally in your browser. Export a backup anytime ({Object.keys(data.records).length} logged{' '}
          {Object.keys(data.records).length === 1 ? 'day' : 'days'}).
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={handleExportJSON}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#2A2E2A] bg-[#202320] px-4 py-2.5 text-xs font-semibold text-[#F5F5F0] transition-colors hover:border-[#3A403A] hover:bg-[#262A26]"
          >
            <Download className="h-3.5 w-3.5 text-[#B7F36B]" />
            Export JSON
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#2A2E2A] bg-[#202320] px-4 py-2.5 text-xs font-semibold text-[#F5F5F0] transition-colors hover:border-[#3A403A] hover:bg-[#262A26]"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#B7F36B]" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#2A2E2A] bg-[#202320] px-4 py-2.5 text-xs font-semibold text-[#F5F5F0] transition-colors hover:border-[#3A403A] hover:bg-[#262A26]"
          >
            <Upload className="h-3.5 w-3.5 text-[#969B94]" />
            Import JSON
          </button>

          <button
            type="button"
            onClick={() => setClearConfirmOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E06C65]/30 bg-[#E06C65]/10 px-4 py-2.5 text-xs font-semibold text-[#E06C65] transition-colors hover:bg-[#E06C65]/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear All Data
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFileChange}
          className="hidden"
          aria-label="Import BulkLog JSON backup"
        />

        {importError ? (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#E06C65]/30 bg-[#E06C65]/10 px-3.5 py-2.5 text-xs text-[#E06C65]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{importError}</span>
          </div>
        ) : null}
      </section>

      <ConfirmDialog
        open={pendingImport !== null}
        onClose={() => setPendingImport(null)}
        onConfirm={() => {
          if (!pendingImport) return;
          importData(pendingImport.data);
          showToast(
            `Backup restored (${pendingImport.recordCount} daily ${
              pendingImport.recordCount === 1 ? 'record' : 'records'
            })`
          );
        }}
        title="Restore JSON backup?"
        description={
          pendingImport
            ? `This will replace your current profile and records with ${pendingImport.recordCount} daily ${
                pendingImport.recordCount === 1 ? 'record' : 'records'
              } from the backup file.`
            : ''
        }
        confirmLabel="Restore backup"
      />

      <ConfirmDialog
        open={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        onConfirm={() => {
          resetAllData();
          showToast('All BulkLog data cleared', 'info');
        }}
        title="Clear all data?"
        description="This permanently deletes all logged meals, weight entries, and profile settings stored in this browser, and restarts onboarding."
        confirmLabel="Clear everything"
        destructive
      />
    </div>
  );
}
