export type MealCategory = 'breakfast' | 'lunch' | 'snacks' | 'dinner';

export type MealCalorieSplit = Record<MealCategory, number>;

export type WeightUnit = 'kg' | 'lb';
export type HeightUnit = 'cm' | 'ft';

export type ShakeStatus = 'completed' | 'skipped' | 'unset';
export type TrainingStatus = 'trained' | 'rest' | 'unset';

export type WeightRange = '7d' | '30d' | '3m' | '1y' | 'all';
export type CalorieRange = '7d' | '30d' | '3m';

export interface UserProfile {
  heightCm: number | null;
  heightUnit: HeightUnit;
  weightUnit: WeightUnit;
  startingWeightKg: number | null;
  targetWeightKg: number | null;
  dailyCalorieTarget: number | null;
  mealCalorieSplit: MealCalorieSplit;
  preferredGainRatePct: number;
  onboardingCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DailyMeals {
  breakfast: number | null;
  lunch: number | null;
  snacks: number | null;
  dinner: number | null;
}

export interface DailyRecord {
  date: string; // YYYY-MM-DD in local calendar
  meals: DailyMeals;
  weightKg: number | null;
  weightLoggedAt: string | null;
  shakeStatus: ShakeStatus;
  trainingStatus: TrainingStatus;
  updatedAt: string;
}

export interface BulkLogData {
  version: number;
  profile: UserProfile;
  records: Record<string, DailyRecord>;
}

export interface MealMeta {
  key: MealCategory;
  label: string;
  shortLabel: string;
  presets: number[];
  hint: string;
}

export const MEAL_CATEGORIES: MealMeta[] = [
  {
    key: 'breakfast',
    label: 'Breakfast',
    shortLabel: 'B',
    presets: [350, 500, 700, 900],
    hint: 'Morning meal or oats & eggs estimate',
  },
  {
    key: 'lunch',
    label: 'Lunch',
    shortLabel: 'L',
    presets: [500, 700, 900, 1100],
    hint: 'Midday plate or meal estimate',
  },
  {
    key: 'snacks',
    label: 'Snacks',
    shortLabel: 'S',
    presets: [200, 350, 500, 750],
    hint: 'Nuts, yogurt, shakes, or extra bites',
  },
  {
    key: 'dinner',
    label: 'Dinner',
    shortLabel: 'D',
    presets: [550, 750, 950, 1200],
    hint: 'Evening meal estimate',
  },
];

export const CURRENT_STORAGE_VERSION = 1;
export const STORAGE_KEY = 'bulklog_data_v1';
export const DEFAULT_GAIN_RATE_PCT = 0.5;
export const DEFAULT_MEAL_CALORIE_SPLIT: MealCalorieSplit = {
  breakfast: 25,
  lunch: 30,
  snacks: 15,
  dinner: 30,
};
