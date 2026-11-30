'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { BrandMark } from '@/components/ui/BrandMark';
import { useBulkLog } from '@/context/BulkLogContext';
import {
  displayValueToKg,
  ftInToCm,
  getWeightInputBounds,
} from '@/lib/units';
import type { HeightUnit, WeightUnit } from '@/types/bulklog';

export function OnboardingView() {
  const router = useRouter();
  const { completeOnboarding, showToast } = useBulkLog();

  const [weightUnit, setWeightUnit] = useState<WeightUnit>('kg');
  const [heightUnit, setHeightUnit] = useState<HeightUnit>('cm');

  const [heightCmInput, setHeightCmInput] = useState('');
  const [heightFtInput, setHeightFtInput] = useState('');
  const [heightInInput, setHeightInInput] = useState('');

  const [startingWeightInput, setStartingWeightInput] = useState('');
  const [targetWeightInput, setTargetWeightInput] = useState('');
  const [calorieTargetInput, setCalorieTargetInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const bounds = getWeightInputBounds(weightUnit);

  const handleUnitModeChange = (mode: 'metric' | 'imperial') => {
    if (mode === 'metric') {
      setWeightUnit('kg');
      setHeightUnit('cm');
    } else {
      setWeightUnit('lb');
      setHeightUnit('ft');
    }
    setError(null);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    let heightCm: number | null = null;
    if (heightUnit === 'cm') {
      if (heightCmInput.trim()) {
        const cm = Number(heightCmInput.trim());
        if (!Number.isFinite(cm) || cm < 90 || cm > 250) {
          setError('Height must be between 90 and 250 cm.');
          return;
        }
        heightCm = Math.round(cm);
      }
    } else {
      if (heightFtInput.trim() || heightInInput.trim()) {
        const ft = Number(heightFtInput.trim() || '0');
        const inches = Number(heightInInput.trim() || '0');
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
        heightCm = ftInToCm(ft, inches);
      }
    }

    let startingWeightKg: number | null = null;
    if (startingWeightInput.trim()) {
      const val = Number(startingWeightInput.trim());
      if (!Number.isFinite(val) || val < bounds.min || val > bounds.max) {
        setError(
          `Starting weight must be between ${bounds.min} and ${bounds.max} ${weightUnit}.`
        );
        return;
      }
      startingWeightKg = displayValueToKg(val, weightUnit);
    }

    let targetWeightKg: number | null = null;
    if (targetWeightInput.trim()) {
      const val = Number(targetWeightInput.trim());
      if (!Number.isFinite(val) || val < bounds.min || val > bounds.max) {
        setError(
          `Target weight must be between ${bounds.min} and ${bounds.max} ${weightUnit}.`
        );
        return;
      }
      targetWeightKg = displayValueToKg(val, weightUnit);
    }

    let dailyCalorieTarget: number | null = null;
    if (calorieTargetInput.trim()) {
      const kcal = Number(calorieTargetInput.trim());
      if (!Number.isFinite(kcal) || kcal < 800 || kcal > 10000) {
        setError('Daily calorie target must be between 800 and 10,000 kcal.');
        return;
      }
      dailyCalorieTarget = Math.round(kcal);
    }

    completeOnboarding({
      heightCm,
      heightUnit,
      weightUnit,
      startingWeightKg,
      targetWeightKg,
      dailyCalorieTarget,
    });

    showToast('Welcome to BulkLog. Ready to log today.');
    router.push('/');
  };

  const handleSkipAll = () => {
    completeOnboarding({
      heightUnit,
      weightUnit,
    });
    showToast('Setup skipped — you can update stats anytime in Profile.', 'info');
    router.push('/');
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#101110] px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex items-center gap-3">
          <BrandMark className="h-9 w-9" />
          <div>
            <span className="text-base font-semibold tracking-tight text-[#F5F5F0]">
              BulkLog
            </span>
            <p className="text-xs text-[#969B94]">
              Eat → Log → Weigh → Track Progress
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-6 sm:p-7">
          <h1 className="text-2xl font-semibold tracking-tight text-[#F5F5F0]">
            Your bulking journey starts here.
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#969B94]">
            No complicated tracking. Just a few simple daily check-ins.
          </p>

          <div className="mt-5 flex items-center justify-between rounded-xl border border-[#2A2E2A] bg-[#101110] p-1">
            <button
              type="button"
              onClick={() => handleUnitModeChange('metric')}
              className={
                weightUnit === 'kg'
                  ? 'flex-1 rounded-lg bg-[#202320] py-2 text-xs font-semibold text-[#F5F5F0] transition-colors'
                  : 'flex-1 rounded-lg py-2 text-xs font-medium text-[#969B94] transition-colors hover:text-[#F5F5F0]'
              }
            >
              Metric (kg / cm)
            </button>
            <button
              type="button"
              onClick={() => handleUnitModeChange('imperial')}
              className={
                weightUnit === 'lb'
                  ? 'flex-1 rounded-lg bg-[#202320] py-2 text-xs font-semibold text-[#F5F5F0] transition-colors'
                  : 'flex-1 rounded-lg py-2 text-xs font-medium text-[#969B94] transition-colors hover:text-[#F5F5F0]'
              }
            >
              Imperial (lb / ft)
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            {heightUnit === 'cm' ? (
              <div>
                <label
                  htmlFor="onboarding-height-cm"
                  className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#969B94]"
                >
                  <span>Height</span>
                  <span className="text-[#696E67]">Optional</span>
                </label>
                <div className="relative flex items-center">
                  <input
                    id="onboarding-height-cm"
                    type="number"
                    inputMode="numeric"
                    value={heightCmInput}
                    onChange={(e) => setHeightCmInput(e.target.value)}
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
                <span className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#969B94]">
                  <span>Height</span>
                  <span className="text-[#696E67]">Optional</span>
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="relative flex items-center">
                    <input
                      aria-label="Height feet"
                      type="number"
                      inputMode="numeric"
                      value={heightFtInput}
                      onChange={(e) => setHeightFtInput(e.target.value)}
                      placeholder="5"
                      className="w-full rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-2.5 pr-10 text-sm tabular-nums text-[#F5F5F0] placeholder:text-[#696E67] focus:border-[#B7F36B] focus:outline-none"
                    />
                    <span className="pointer-events-none absolute right-3.5 text-xs text-[#969B94]">
                      ft
                    </span>
                  </div>
                  <div className="relative flex items-center">
                    <input
                      aria-label="Height inches"
                      type="number"
                      inputMode="numeric"
                      value={heightInInput}
                      onChange={(e) => setHeightInInput(e.target.value)}
                      placeholder="9"
                      className="w-full rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-2.5 pr-10 text-sm tabular-nums text-[#F5F5F0] placeholder:text-[#696E67] focus:border-[#B7F36B] focus:outline-none"
                    />
                    <span className="pointer-events-none absolute right-3.5 text-xs text-[#969B94]">
                      in
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="onboarding-start-weight"
                  className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#969B94]"
                >
                  <span>Starting weight</span>
                  <span className="text-[#696E67]">Optional</span>
                </label>
                <div className="relative flex items-center">
                  <input
                    id="onboarding-start-weight"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    value={startingWeightInput}
                    onChange={(e) => setStartingWeightInput(e.target.value)}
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
                  htmlFor="onboarding-target-weight"
                  className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#969B94]"
                >
                  <span>Target weight</span>
                  <span className="text-[#696E67]">Optional</span>
                </label>
                <div className="relative flex items-center">
                  <input
                    id="onboarding-target-weight"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    value={targetWeightInput}
                    onChange={(e) => setTargetWeightInput(e.target.value)}
                    placeholder={weightUnit === 'kg' ? '64.0' : '141.0'}
                    className="w-full rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-2.5 pr-11 text-sm tabular-nums text-[#F5F5F0] placeholder:text-[#696E67] focus:border-[#B7F36B] focus:outline-none"
                  />
                  <span className="pointer-events-none absolute right-3.5 text-xs text-[#969B94]">
                    {weightUnit}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="onboarding-cal-target"
                className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#969B94]"
              >
                <span>Daily calorie target</span>
                <span className="text-[#696E67]">Optional</span>
              </label>
              <div className="relative flex items-center">
                <input
                  id="onboarding-cal-target"
                  type="number"
                  inputMode="numeric"
                  step={50}
                  value={calorieTargetInput}
                  onChange={(e) => setCalorieTargetInput(e.target.value)}
                  placeholder="e.g. 2600"
                  className="w-full rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-2.5 pr-14 text-sm tabular-nums text-[#F5F5F0] placeholder:text-[#696E67] focus:border-[#B7F36B] focus:outline-none"
                />
                <span className="pointer-events-none absolute right-3.5 text-xs text-[#969B94]">
                  kcal
                </span>
              </div>
            </div>

            {error ? (
              <p className="rounded-xl border border-[#E06C65]/30 bg-[#E06C65]/10 px-3.5 py-2 text-xs font-medium text-[#E06C65]">
                {error}
              </p>
            ) : null}

            <div className="pt-2">
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#B7F36B] px-5 py-3 text-sm font-semibold text-[#101110] transition-colors hover:bg-[#C6F785] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B7F36B]/70"
              >
                Continue to Today
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={handleSkipAll}
                className="mt-2.5 w-full rounded-xl py-2 text-center text-xs font-medium text-[#969B94] transition-colors hover:text-[#F5F5F0]"
              >
                Skip for now — go straight to dashboard
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
