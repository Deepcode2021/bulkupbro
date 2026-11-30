'use client';

import React, { useRef, useState } from 'react';
import { AlertCircle, History, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { formatShortDate } from '@/lib/dates';
import { MEAL_CATEGORIES, type MealCategory } from '@/types/bulklog';

const QUICK_ADD_AMOUNTS = [100, 200, 300, 500] as const;

interface MealModalProps {
  open: boolean;
  onClose: () => void;
  meal: MealCategory;
  dateKey: string;
  isToday?: boolean;
  initialCalories: number | null;
  mealTarget: number | null;
  lastMealEntry: { date: string; calories: number } | null;
  onSave: (calories: number) => void;
  onDelete: () => void;
}

function MealModalForm({
  meal,
  initialCalories,
  mealTarget,
  lastMealEntry,
  onSave,
  onDelete,
  onClose,
}: {
  meal: MealCategory;
  initialCalories: number | null;
  mealTarget: number | null;
  lastMealEntry: { date: string; calories: number } | null;
  onSave: (calories: number) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const meta = MEAL_CATEGORIES.find((m) => m.key === meal) ?? MEAL_CATEGORIES[0];
  const inputRef = useRef<HTMLInputElement>(null);

  const [value, setValue] = useState(
    initialCalories !== null ? String(initialCalories) : ''
  );
  const [error, setError] = useState<string | null>(null);

  const trimmed = value.trim();
  const parsedInput = trimmed === '' ? null : Number(trimmed);
  const hasValidNonNegativeNumber =
    parsedInput !== null &&
    Number.isFinite(parsedInput) &&
    parsedInput >= 0 &&
    parsedInput <= 10000;

  const previewCalories = hasValidNonNegativeNumber
    ? Math.round(parsedInput)
    : 0;

  const remainingVsTarget =
    mealTarget !== null ? mealTarget - previewCalories : null;
  const isOverBudget =
    mealTarget !== null &&
    hasValidNonNegativeNumber &&
    previewCalories > mealTarget;
  const overBudgetAmount =
    isOverBudget && mealTarget !== null ? previewCalories - mealTarget : 0;

  const progressPct =
    mealTarget && mealTarget > 0
      ? Math.min(100, Math.round((previewCalories / mealTarget) * 100))
      : 0;

  const handleQuickAdd = (delta: number) => {
    const base =
      parsedInput !== null && Number.isFinite(parsedInput) && parsedInput >= 0
        ? Math.round(parsedInput)
        : 0;
    const next = base + delta;
    setValue(String(next));
    setError(null);
  };

  const handleAdjustAmount = () => {
    inputRef.current?.focus();
    inputRef.current?.select();
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (trimmed === '') {
      setError('Enter an approximate calorie amount.');
      return;
    }
    if (
      parsedInput === null ||
      !Number.isFinite(parsedInput) ||
      parsedInput < 0 ||
      parsedInput > 10000
    ) {
      setError('Enter a valid non-negative calorie number (0–10,000).');
      return;
    }
    onSave(Math.round(parsedInput));
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="space-y-4">
        {/* Budget & Live Remaining Summary */}
        {mealTarget !== null ? (
          <div className="rounded-xl border border-[#2A2E2A] bg-[#202320] p-3.5">
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <span className="block text-[11px] text-[#969B94]">
                  Meal target
                </span>
                <span className="mt-0.5 block font-semibold tabular-nums text-[#F5F5F0]">
                  {mealTarget.toLocaleString('en-US')} kcal
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-[#969B94]">
                  Already recorded
                </span>
                <span className="mt-0.5 block font-semibold tabular-nums text-[#F5F5F0]">
                  {(initialCalories ?? 0).toLocaleString('en-US')} kcal
                </span>
              </div>
              <div className="text-right">
                <span className="block text-[11px] text-[#969B94]">
                  Remaining
                </span>
                {remainingVsTarget !== null && remainingVsTarget > 0 ? (
                  <span className="mt-0.5 block font-semibold tabular-nums text-[#F5F5F0]">
                    {remainingVsTarget.toLocaleString('en-US')} kcal
                  </span>
                ) : remainingVsTarget === 0 ? (
                  <span className="mt-0.5 block font-semibold text-[#B7F36B]">
                    Target reached
                  </span>
                ) : (
                  <span className="mt-0.5 block font-semibold tabular-nums text-[#E6B86A]">
                    +{overBudgetAmount.toLocaleString('en-US')} over
                  </span>
                )}
              </div>
            </div>

            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#101110]">
              <div
                className={`h-full rounded-full transition-all duration-150 ${
                  isOverBudget ? 'bg-[#E6B86A]' : 'bg-[#B7F36B]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        ) : initialCalories !== null ? (
          <div className="flex items-center justify-between rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-2.5 text-xs">
            <span className="text-[#969B94]">Already recorded</span>
            <span className="font-semibold tabular-nums text-[#F5F5F0]">
              {initialCalories.toLocaleString('en-US')} kcal
            </span>
          </div>
        ) : null}

        {/* Numeric Calorie Input */}
        <div>
          <label
            htmlFor="meal-calories-input"
            className="mb-1.5 block text-xs font-medium text-[#969B94]"
          >
            How many calories did you eat?
          </label>
          <div className="relative flex items-center">
            <input
              ref={inputRef}
              id="meal-calories-input"
              type="number"
              inputMode="numeric"
              min={0}
              max={10000}
              step={10}
              autoFocus
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                if (error) setError(null);
              }}
              placeholder={
                mealTarget !== null ? `e.g. ${mealTarget}` : 'e.g. 650'
              }
              className="w-full rounded-xl border border-[#2A2E2A] bg-[#202320] px-4 py-3 pr-16 text-xl font-semibold tabular-nums text-[#F5F5F0] placeholder:text-[#696E67] focus:border-[#B7F36B] focus:outline-none"
            />
            <span className="pointer-events-none absolute right-4 text-sm font-medium text-[#969B94]">
              kcal
            </span>
          </div>

          {error ? (
            <p className="mt-1.5 text-xs font-medium text-[#E06C65]">{error}</p>
          ) : (
            <p className="mt-1.5 text-xs text-[#969B94]">
              Rough estimate is enough — {meta.hint.toLowerCase()}.
            </p>
          )}
        </div>

        {/* Quick-Add Options */}
        <div>
          <p className="mb-2 text-xs font-medium text-[#969B94]">Quick-add</p>
          <div className="grid grid-cols-4 gap-2">
            {QUICK_ADD_AMOUNTS.map((delta) => (
              <button
                key={delta}
                type="button"
                onClick={() => handleQuickAdd(delta)}
                className="rounded-lg border border-[#2A2E2A] bg-[#202320] py-2 text-xs font-semibold tabular-nums text-[#F5F5F0] transition-colors hover:border-[#B7F36B]/40 hover:bg-[#262A26] hover:text-[#B7F36B]"
              >
                +{delta}
              </button>
            ))}
          </div>
        </div>

        {/* Repeat Last Meal */}
        {lastMealEntry !== null ? (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#2A2E2A] bg-[#202320]/60 px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-xs text-[#969B94]">
              <History className="h-3.5 w-3.5 shrink-0 text-[#969B94]" />
              <span>
                Last {meta.label.toLowerCase()}:{' '}
                <strong className="font-semibold tabular-nums text-[#F5F5F0]">
                  {lastMealEntry.calories.toLocaleString('en-US')} kcal
                </strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setValue(String(lastMealEntry.calories));
                setError(null);
              }}
              className="shrink-0 rounded-lg bg-[#262A26] px-2.5 py-1 text-xs font-semibold tabular-nums text-[#B7F36B] transition-colors hover:bg-[#303530]"
            >
              Use {lastMealEntry.calories.toLocaleString('en-US')} kcal
            </button>
          </div>
        ) : null}

        {/* Non-restrictive Over-Budget Notice */}
        {isOverBudget ? (
          <div
            role="status"
            className="rounded-xl border border-[#E6B86A]/35 bg-[#E6B86A]/10 p-3.5"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E6B86A]" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#F5F5F0]">
                  You are {overBudgetAmount.toLocaleString('en-US')} kcal above your{' '}
                  {meta.label.toLowerCase()} target.
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#969B94]">
                  Meal budgets are flexible guides — your actual intake ({previewCalories.toLocaleString('en-US')} kcal) will be saved as entered.
                </p>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        {initialCalories !== null ? (
          <button
            type="button"
            onClick={() => {
              onDelete();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A2E2A] px-3 py-2.5 text-xs font-medium text-[#E06C65] transition-colors hover:border-[#E06C65]/40 hover:bg-[#E06C65]/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        ) : (
          <span />
        )}

        <div className="flex items-center gap-2">
          {isOverBudget ? (
            <button
              type="button"
              onClick={handleAdjustAmount}
              className="rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-2.5 text-xs font-medium text-[#F5F5F0] transition-colors hover:bg-[#262A26]"
            >
              Adjust amount
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#2A2E2A] bg-[#202320] px-4 py-2.5 text-sm font-medium text-[#F5F5F0] transition-colors hover:bg-[#262A26]"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            className="rounded-xl bg-[#B7F36B] px-5 py-2.5 text-sm font-semibold text-[#101110] transition-colors hover:bg-[#C6F785]"
          >
            {isOverBudget ? 'Save anyway' : 'Save Meal'}
          </button>
        </div>
      </div>

      {isOverBudget ? (
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-1 text-xs font-medium text-[#969B94] hover:text-[#F5F5F0]"
          >
            Cancel
          </button>
        </div>
      ) : null}
    </form>
  );
}

export function MealModal({
  open,
  onClose,
  meal,
  dateKey,
  isToday = true,
  initialCalories,
  mealTarget,
  lastMealEntry,
  onSave,
  onDelete,
}: MealModalProps) {
  const meta = MEAL_CATEGORIES.find((m) => m.key === meal) ?? MEAL_CATEGORIES[0];
  const title = `${initialCalories !== null ? 'Edit' : 'Add'} ${meta.label}`;
  const subtitle = isToday
    ? `${initialCalories !== null ? 'Update' : 'Log'} approximate calories for today`
    : `${initialCalories !== null ? 'Update' : 'Log'} entry for ${formatShortDate(dateKey)}`;

  return (
    <Modal open={open} onClose={onClose} title={title} subtitle={subtitle}>
      {open ? (
        <MealModalForm
          key={`${meal}-${dateKey}-${initialCalories ?? 'new'}-${mealTarget ?? 'none'}`}
          meal={meal}
          initialCalories={initialCalories}
          mealTarget={mealTarget}
          lastMealEntry={lastMealEntry}
          onSave={onSave}
          onDelete={onDelete}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}
