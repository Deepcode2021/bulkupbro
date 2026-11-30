'use client';

import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';

interface CalorieTargetModalProps {
  open: boolean;
  onClose: () => void;
  initialTarget: number | null;
  onSave: (target: number | null) => void;
}

function CalorieTargetForm({
  initialTarget,
  onSave,
  onClose,
}: {
  initialTarget: number | null;
  onSave: (target: number | null) => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState(
    initialTarget !== null ? String(initialTarget) : ''
  );
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) {
      onSave(null);
      onClose();
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 800 || parsed > 10000) {
      setError('Enter a target between 800 and 10,000 kcal, or leave empty.');
      return;
    }
    onSave(Math.round(parsed));
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="space-y-4">
        <div>
          <label
            htmlFor="daily-target-input"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#969B94]"
          >
            Daily calorie target (optional)
          </label>
          <div className="relative flex items-center">
            <input
              id="daily-target-input"
              type="number"
              inputMode="numeric"
              min={800}
              max={10000}
              step={50}
              autoFocus
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g. 2800"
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
              Set a personal calorie reference to guide your daily surplus. Adjust it anytime based on how your weekly weight trend responds.
            </p>
          )}
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between gap-2">
        {initialTarget !== null ? (
          <button
            type="button"
            onClick={() => {
              onSave(null);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A2E2A] px-3 py-2.5 text-xs font-medium text-[#E06C65] transition-colors hover:border-[#E06C65]/40 hover:bg-[#E06C65]/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear target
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
            Save Target
          </button>
        </div>
      </div>
    </form>
  );
}

export function CalorieTargetModal({
  open,
  onClose,
  initialTarget,
  onSave,
}: CalorieTargetModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Daily Calorie Target"
      subtitle="Optional reference for your daily surplus"
    >
      {open ? (
        <CalorieTargetForm
          key={initialTarget ?? 'none'}
          initialTarget={initialTarget}
          onSave={onSave}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}
