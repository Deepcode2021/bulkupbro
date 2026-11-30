import type { HeightUnit, WeightUnit } from '@/types/bulklog';

const KG_TO_LB = 2.20462262185;
const CM_PER_INCH = 2.54;

export function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

export function kgToDisplayValue(kg: number, unit: WeightUnit): number {
  if (unit === 'kg') return roundTo(kg, 1);
  return roundTo(kg * KG_TO_LB, 1);
}

export function displayValueToKg(value: number, unit: WeightUnit): number {
  if (unit === 'kg') return roundTo(value, 3);
  return roundTo(value / KG_TO_LB, 3);
}

export function formatWeight(
  kg: number | null | undefined,
  unit: WeightUnit,
  includeUnit = true
): string {
  if (kg === null || kg === undefined || Number.isNaN(kg)) {
    return '—';
  }
  const converted = kgToDisplayValue(kg, unit);
  const formatted = converted.toFixed(1);
  return includeUnit ? `${formatted} ${unit}` : formatted;
}

export function formatWeightDelta(
  deltaKg: number | null | undefined,
  unit: WeightUnit
): string {
  if (deltaKg === null || deltaKg === undefined || Number.isNaN(deltaKg)) {
    return '—';
  }
  const raw = unit === 'kg' ? deltaKg : deltaKg * KG_TO_LB;
  const rounded = roundTo(raw, 1);
  const sign = rounded > 0 ? '+' : rounded < 0 ? '-' : '';
  return `${sign}${Math.abs(rounded).toFixed(1)} ${unit}`;
}

export function cmToFtIn(cm: number): { feet: number; inches: number } {
  const totalInches = Math.round(cm / CM_PER_INCH);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return { feet, inches };
}

export function ftInToCm(feet: number, inches: number): number {
  const totalInches = feet * 12 + inches;
  return roundTo(totalInches * CM_PER_INCH, 2);
}

export function formatHeight(
  cm: number | null | undefined,
  unit: HeightUnit
): string {
  if (cm === null || cm === undefined || Number.isNaN(cm)) {
    return '—';
  }
  if (unit === 'cm') {
    return `${Math.round(cm)} cm`;
  }
  const { feet, inches } = cmToFtIn(cm);
  return `${feet}' ${inches}"`;
}

export function formatCalories(kcal: number | null | undefined): string {
  if (kcal === null || kcal === undefined || Number.isNaN(kcal)) {
    return '—';
  }
  return `${Math.round(kcal).toLocaleString('en-US')} kcal`;
}

export function getWeightInputBounds(unit: WeightUnit): {
  min: number;
  max: number;
  step: string;
  placeholder: string;
} {
  if (unit === 'kg') {
    return { min: 25, max: 300, step: '0.1', placeholder: '56.4' };
  }
  return { min: 55, max: 660, step: '0.1', placeholder: '124.3' };
}
