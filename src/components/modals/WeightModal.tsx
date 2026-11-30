'use client';

import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { formatShortDate } from '@/lib/dates';
import {
  displayValueToKg,
  getWeightInputBounds,
  kgToDisplayValue,
} from '@/lib/units';
import type { WeightUnit } from '@/types/bulklog';

interface WeightModalProps {
  open: boolean;
  onClose: () => void;
  dateKey: string;
  isToday?: boolean;
  unit: WeightUnit;
  initialWeightKg: number | null;
  referenceWeightKg: number | null;
  onSave: (weightKg: number) => void;
  onDelete?: () => void;
}

function WeightModalForm({
  unit,
  initialWeightKg,
  referenceWeightKg,
  onSave,
  onDelete,
  onClose,
}: {
  unit: WeightUnit;
  initialWeightKg: number | null;
  referenceWeightKg: number | null;
  onSave: (weightKg: number) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const bounds = getWeightInputBounds(unit);
  const initialDisplay =
    initialWeightKg !== null
      ? kgToDisplayValue(initialWeightKg, unit).toFixed(1)
      : '';

  const [value, setValue] = useState(initialDisplay);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) {
      setError('Enter your bodyweight.');
      return;
    }
    const parsed = Number(trimmed);
    if (
      !Number.isFinite(parsed) ||
      parsed < bounds.min ||
      parsed > bounds.max
    ) {
      setError(
        `Enter a valid weight between ${bounds.min} and ${bounds.max} ${unit}.`
      );
      return;
    }
    onSave(displayValueToKg(parsed, unit));
    onClose();
  };

  const quickSuggested =
    initialWeightKg === null && referenceWeightKg !== null
      ? kgToDisplayValue(referenceWeightKg, unit).toFixed(1)
      : null;

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="space-y-4">
        <div>
          <label
            htmlFor="weight-entry-input"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#969B94]"
          >
            Bodyweight ({unit})
          </label>
          <div className="relative flex items-center">
            <input
              id="weight-entry-input"
              type="number"
              inputMode="decimal"
              step={bounds.step}
              min={bounds.min}
              max={bounds.max}
              autoFocus
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                if (error) setError(null);
              }}
              placeholder={quickSuggested ?? bounds.placeholder}
              className="w-full rounded-xl border border-[#2A2E2A] bg-[#202320] px-4 py-3 pr-14 text-xl font-semibold tabular-nums text-[#F5F5F0] placeholder:text-[#696E67] focus:border-[#B7F36B] focus:outline-none"
            />
            <span className="pointer-events-none absolute right-4 text-sm font-medium text-[#969B94]">
              {unit}
            </span>
          </div>

          {error ? (
            <p className="mt-1.5 text-xs font-medium text-[#E06C65]">{error}</p>
          ) : (
            <p className="mt-1.5 text-xs text-[#969B94]">
              Morning weigh-ins give the clearest weekly average, though anytime counts.
            </p>
          )}
        </div>

        {quickSuggested ? (
          <div className="flex items-center justify-between rounded-xl border border-[#2A2E2A] bg-[#202320]/60 px-3.5 py-2.5">
            <span className="text-xs text-[#969B94]">
              Previous weigh-in: <strong className="text-[#F5F5F0]">{quickSuggested} {unit}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setValue(quickSuggested);
                setError(null);
              }}
              className="rounded-lg bg-[#262A26] px-2.5 py-1 text-xs font-medium text-[#B7F36B] transition-colors hover:bg-[#2F342F]"
            >
              Use {quickSuggested}
            </button>
          </div>
        ) : null}
      </div>

      <div className="mt-6 flex items-center justify-between gap-2">
        {initialWeightKg !== null && onDelete ? (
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
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#2A2E2A] bg-[#202320] px-4 py-2.5 text-sm font-medium text-[#F5F5F0] transition-colors hover:bg-[#262A26]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#B7F36B] px-5 py-2.5 text-sm font-semibold text-[#101110] transition-colors hover:bg-[#C6F785]"
          >
            Save
          </button>
        </div>
      </div>
    </form>
  );
}

export function WeightModal({
  open,
  onClose,
  dateKey,
  isToday = true,
  unit,
  initialWeightKg,
  referenceWeightKg,
  onSave,
  onDelete,
}: WeightModalProps) {
  const title = initialWeightKg !== null ? 'Edit Weight' : 'Log Weight';
  const subtitle = isToday
    ? 'Record today’s scale weight'
    : `Weigh-in for ${formatShortDate(dateKey)}`;

  return (
    <Modal open={open} onClose={onClose} title={title} subtitle={subtitle}>
      {open ? (
        <WeightModalForm
          key={`${dateKey}-${unit}-${initialWeightKg ?? 'new'}`}
          unit={unit}
          initialWeightKg={initialWeightKg}
          referenceWeightKg={referenceWeightKg}
          onSave={onSave}
          onDelete={onDelete}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}
