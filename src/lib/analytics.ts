import {
  addDays,
  daysBetween,
  getRangeDates,
  getTodayKey,
  getWeekDates,
  getWeekStartKey,
} from '@/lib/dates';
import { formatWeight, formatWeightDelta } from '@/lib/units';
import {
  type BulkLogData,
  type CalorieRange,
  DEFAULT_MEAL_CALORIE_SPLIT,
  type DailyMeals,
  type DailyRecord,
  MEAL_CATEGORIES,
  type MealCalorieSplit,
  type MealCategory,
  type WeightRange,
  type WeightUnit,
} from '@/types/bulklog';

export interface WeightEntryPoint {
  date: string;
  weightKg: number;
  trendKg: number | null;
}

export interface CalorieEntryPoint {
  date: string;
  totalKcal: number;
  hasMeals: boolean;
  meals: DailyMeals;
}

export interface WeightSummary {
  latestEntry: { date: string; weightKg: number } | null;
  previousEntry: { date: string; weightKg: number } | null;
  deltaFromPreviousKg: number | null;
  startingWeightKg: number | null;
  deltaFromStartKg: number | null;
  allWeightEntries: Array<{ date: string; weightKg: number }>;
}

export interface WeeklyComparison {
  thisWeekStart: string;
  thisWeekEnd: string;
  previousWeekStart: string;
  previousWeekEnd: string;
  thisWeekAverageKg: number | null;
  thisWeekCount: number;
  previousWeekAverageKg: number | null;
  previousWeekCount: number;
  changeKg: number | null;
  hasReliableComparison: boolean;
}

export interface WeeklySummaryMetrics {
  weekStart: string;
  weekEnd: string;
  averageWeightKg: number | null;
  weightChangeKg: number | null;
  averageCalories: number | null;
  calorieDaysLogged: number;
  mealsLogged: number;
  totalMealSlots: number;
  trainedDays: number;
  restDays: number;
  shakesCompleted: number;
}

export interface ConsistencyDay {
  date: string;
  isToday: boolean;
  isFuture: boolean;
  meals: Record<MealCategory, boolean>;
  loggedCount: number;
}

export interface MilestoneItem {
  id: string;
  title: string;
  description: string;
  achieved: boolean;
  progressPct: number;
  targetDeltaKg?: number;
}

export interface ProgressInsight {
  id: string;
  text: string;
  tone: 'positive' | 'neutral';
}

export function getMealTotalCalories(meals: DailyMeals): number {
  return (
    (meals.breakfast ?? 0) +
    (meals.lunch ?? 0) +
    (meals.snacks ?? 0) +
    (meals.dinner ?? 0)
  );
}

export function hasAnyMealLogged(meals: DailyMeals): boolean {
  return (
    meals.breakfast !== null ||
    meals.lunch !== null ||
    meals.snacks !== null ||
    meals.dinner !== null
  );
}

export function countLoggedMeals(meals: DailyMeals): number {
  let count = 0;
  for (const cat of MEAL_CATEGORIES) {
    if (meals[cat.key] !== null) count += 1;
  }
  return count;
}

export function isValidMealCalorieSplit(split: MealCalorieSplit): boolean {
  let sum = 0;
  for (const cat of MEAL_CATEGORIES) {
    const pct = split[cat.key];
    if (
      typeof pct !== 'number' ||
      !Number.isFinite(pct) ||
      !Number.isInteger(pct) ||
      pct < 0 ||
      pct > 100
    ) {
      return false;
    }
    sum += pct;
  }
  return sum === 100;
}

/**
 * Calculates individual integer calorie budgets for all 4 meal categories
 * from the daily calorie target and percentage allocation using largest-remainder
 * rounding so the meal targets sum cleanly to the daily target.
 */
export function calculateMealBudgets(
  dailyCalorieTarget: number | null,
  split: MealCalorieSplit | undefined = DEFAULT_MEAL_CALORIE_SPLIT
): Record<MealCategory, number> | null {
  if (
    dailyCalorieTarget === null ||
    !Number.isFinite(dailyCalorieTarget) ||
    dailyCalorieTarget <= 0
  ) {
    return null;
  }

  const effectiveSplit =
    split && isValidMealCalorieSplit(split)
      ? split
      : DEFAULT_MEAL_CALORIE_SPLIT;

  const target = Math.round(dailyCalorieTarget);
  const items = MEAL_CATEGORIES.map((cat) => {
    const exact = (target * effectiveSplit[cat.key]) / 100;
    const floored = Math.floor(exact);
    return {
      key: cat.key,
      floored,
      remainder: exact - floored,
    };
  });

  const flooredSum = items.reduce((acc, item) => acc + item.floored, 0);
  let leftover = target - flooredSum;

  const byRemainder = [...items].sort((a, b) => b.remainder - a.remainder);
  const budgets: Record<MealCategory, number> = {
    breakfast: 0,
    lunch: 0,
    snacks: 0,
    dinner: 0,
  };

  for (const item of items) {
    budgets[item.key] = item.floored;
  }

  for (let i = 0; i < byRemainder.length && leftover > 0; i++) {
    budgets[byRemainder[i].key] += 1;
    leftover -= 1;
  }

  return budgets;
}

/**
 * Finds the most recent prior recorded entry for a specific meal category
 * before the given local dateKey (excluding the target day itself).
 */
export function getLastMealEntry(
  records: Record<string, DailyRecord>,
  meal: MealCategory,
  beforeDateKey: string
): { date: string; calories: number } | null {
  const priorDates = Object.keys(records)
    .filter((date) => date < beforeDateKey)
    .sort((a, b) => b.localeCompare(a));

  for (const date of priorDates) {
    const kcal = records[date]?.meals[meal];
    if (kcal !== null && kcal !== undefined) {
      return { date, calories: kcal };
    }
  }

  return null;
}

export function getSortedWeightEntries(
  records: Record<string, DailyRecord>
): Array<{ date: string; weightKg: number }> {
  return Object.values(records)
    .filter((r): r is DailyRecord & { weightKg: number } => r.weightKg !== null)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r) => ({ date: r.date, weightKg: r.weightKg }));
}

export function getWeightSummary(data: BulkLogData): WeightSummary {
  const entries = getSortedWeightEntries(data.records);
  const latestEntry = entries.length > 0 ? entries[entries.length - 1] : null;
  const previousEntry = entries.length > 1 ? entries[entries.length - 2] : null;
  const deltaFromPreviousKg =
    latestEntry && previousEntry
      ? latestEntry.weightKg - previousEntry.weightKg
      : null;

  const startingWeightKg =
    data.profile.startingWeightKg ??
    (entries.length > 0 ? entries[0].weightKg : null);

  const deltaFromStartKg =
    latestEntry && startingWeightKg !== null
      ? latestEntry.weightKg - startingWeightKg
      : null;

  return {
    latestEntry,
    previousEntry,
    deltaFromPreviousKg,
    startingWeightKg,
    deltaFromStartKg,
    allWeightEntries: entries,
  };
}

function getStartDateForWeightRange(
  range: WeightRange,
  todayKey: string,
  firstDate: string | null
): string | null {
  switch (range) {
    case '7d':
      return addDays(todayKey, -6);
    case '30d':
      return addDays(todayKey, -29);
    case '3m':
      return addDays(todayKey, -89);
    case '1y':
      return addDays(todayKey, -364);
    case 'all':
      return firstDate;
  }
}

export function getWeightChartSeries(
  data: BulkLogData,
  range: WeightRange,
  todayKey: string = getTodayKey()
): WeightEntryPoint[] {
  const allEntries = getSortedWeightEntries(data.records);
  if (allEntries.length === 0) return [];

  const startKey = getStartDateForWeightRange(range, todayKey, allEntries[0].date);
  const filtered = startKey
    ? allEntries.filter((entry) => entry.date >= startKey && entry.date <= todayKey)
    : allEntries;

  // Compute rolling 7-day average using all recorded entries within [date - 6d, date]
  return filtered.map((entry) => {
    const windowStart = addDays(entry.date, -6);
    const windowPoints = allEntries.filter(
      (candidate) => candidate.date >= windowStart && candidate.date <= entry.date
    );
    const trendKg =
      filtered.length >= 3 && windowPoints.length > 0
        ? windowPoints.reduce((sum, item) => sum + item.weightKg, 0) /
          windowPoints.length
        : null;

    return {
      date: entry.date,
      weightKg: entry.weightKg,
      trendKg,
    };
  });
}

export function getCalorieChartSeries(
  data: BulkLogData,
  range: CalorieRange,
  todayKey: string = getTodayKey()
): CalorieEntryPoint[] {
  const daysBack = range === '7d' ? 6 : range === '30d' ? 29 : 89;
  const startKey = addDays(todayKey, -daysBack);
  const dates = getRangeDates(startKey, todayKey);

  return dates.map((date) => {
    const record = data.records[date];
    if (!record || !hasAnyMealLogged(record.meals)) {
      return {
        date,
        totalKcal: 0,
        hasMeals: false,
        meals: {
          breakfast: null,
          lunch: null,
          snacks: null,
          dinner: null,
        },
      };
    }

    return {
      date,
      totalKcal: getMealTotalCalories(record.meals),
      hasMeals: true,
      meals: record.meals,
    };
  });
}

export function getAverageCaloriesInSeries(
  series: CalorieEntryPoint[]
): number | null {
  const logged = series.filter((d) => d.hasMeals && d.totalKcal > 0);
  if (logged.length === 0) return null;
  const total = logged.reduce((acc, item) => acc + item.totalKcal, 0);
  return Math.round(total / logged.length);
}

function averageNullable(nums: number[]): number | null {
  if (nums.length === 0) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

export function getWeeklyComparison(
  data: BulkLogData,
  todayKey: string = getTodayKey()
): WeeklyComparison {
  const thisWeekStart = getWeekStartKey(todayKey);
  const thisWeekEnd = addDays(thisWeekStart, 6);
  const previousWeekStart = addDays(thisWeekStart, -7);
  const previousWeekEnd = addDays(thisWeekStart, -1);

  const entries = getSortedWeightEntries(data.records);
  const thisWeekWeights = entries
    .filter((e) => e.date >= thisWeekStart && e.date <= thisWeekEnd)
    .map((e) => e.weightKg);
  const prevWeekWeights = entries
    .filter((e) => e.date >= previousWeekStart && e.date <= previousWeekEnd)
    .map((e) => e.weightKg);

  const thisAvg = averageNullable(thisWeekWeights);
  const prevAvg = averageNullable(prevWeekWeights);
  const changeKg =
    thisAvg !== null && prevAvg !== null ? thisAvg - prevAvg : null;

  return {
    thisWeekStart,
    thisWeekEnd,
    previousWeekStart,
    previousWeekEnd,
    thisWeekAverageKg: thisAvg,
    thisWeekCount: thisWeekWeights.length,
    previousWeekAverageKg: prevAvg,
    previousWeekCount: prevWeekWeights.length,
    changeKg,
    hasReliableComparison:
      thisWeekWeights.length >= 2 && prevWeekWeights.length >= 2,
  };
}

export function getWeeklySummaryMetrics(
  data: BulkLogData,
  todayKey: string = getTodayKey()
): WeeklySummaryMetrics {
  const weekStart = getWeekStartKey(todayKey);
  const weekEnd = addDays(weekStart, 6);
  const weekDates = getWeekDates(weekStart);

  const comparison = getWeeklyComparison(data, todayKey);
  const calorieTotals: number[] = [];
  let mealsLogged = 0;
  let trainedDays = 0;
  let restDays = 0;
  let shakesCompleted = 0;

  for (const dateKey of weekDates) {
    const rec = data.records[dateKey];
    if (!rec) continue;

    mealsLogged += countLoggedMeals(rec.meals);
    if (hasAnyMealLogged(rec.meals)) {
      const total = getMealTotalCalories(rec.meals);
      if (total > 0) calorieTotals.push(total);
    }
    if (rec.trainingStatus === 'trained') trainedDays += 1;
    if (rec.trainingStatus === 'rest') restDays += 1;
    if (rec.shakeStatus === 'completed') shakesCompleted += 1;
  }

  const avgCal =
    calorieTotals.length > 0
      ? Math.round(
          calorieTotals.reduce((sum, val) => sum + val, 0) / calorieTotals.length
        )
      : null;

  return {
    weekStart,
    weekEnd,
    averageWeightKg: comparison.thisWeekAverageKg,
    weightChangeKg: comparison.changeKg,
    averageCalories: avgCal,
    calorieDaysLogged: calorieTotals.length,
    mealsLogged,
    totalMealSlots: 28,
    trainedDays,
    restDays,
    shakesCompleted,
  };
}

export function getWeeklyConsistency(
  data: BulkLogData,
  todayKey: string = getTodayKey()
): { days: ConsistencyDay[]; loggedCount: number; totalSlots: number } {
  const weekStart = getWeekStartKey(todayKey);
  const weekDates = getWeekDates(weekStart);

  let loggedCount = 0;
  const days: ConsistencyDay[] = weekDates.map((date) => {
    const rec = data.records[date];
    const meals: Record<MealCategory, boolean> = {
      breakfast: rec?.meals.breakfast !== null && rec?.meals.breakfast !== undefined,
      lunch: rec?.meals.lunch !== null && rec?.meals.lunch !== undefined,
      snacks: rec?.meals.snacks !== null && rec?.meals.snacks !== undefined,
      dinner: rec?.meals.dinner !== null && rec?.meals.dinner !== undefined,
    };
    const count = Object.values(meals).filter(Boolean).length;
    loggedCount += count;

    return {
      date,
      isToday: date === todayKey,
      isFuture: date > todayKey,
      meals,
      loggedCount: count,
    };
  });

  return {
    days,
    loggedCount,
    totalSlots: 28,
  };
}

export function getMilestones(
  data: BulkLogData,
  unit: WeightUnit
): MilestoneItem[] {
  const summary = getWeightSummary(data);
  const gainedKg = summary.deltaFromStartKg;
  const latestKg = summary.latestEntry?.weightKg ?? null;
  const startingKg = summary.startingWeightKg;
  const targetKg = data.profile.targetWeightKg;

  const weightMilestones: Array<{ id: string; kg: number; label: string }> = [
    { id: 'gain-1kg', kg: 1, label: 'First +1 kg gained' },
    { id: 'gain-2kg', kg: 2, label: '+2 kg gained' },
    { id: 'gain-5kg', kg: 5, label: '+5 kg gained' },
    { id: 'gain-10kg', kg: 10, label: '+10 kg gained' },
  ];

  const items: MilestoneItem[] = weightMilestones.map((m) => {
    const achieved = gainedKg !== null && gainedKg >= m.kg;
    const progressPct =
      gainedKg !== null && gainedKg > 0
        ? Math.min(100, Math.round((gainedKg / m.kg) * 100))
        : 0;
    const displayTarget = formatWeightDelta(m.kg, unit);
    return {
      id: m.id,
      title: m.id === 'gain-1kg' ? `First ${displayTarget.replace('+', '')} gained` : `${displayTarget} gained`,
      description: achieved
        ? `Reached based on your recorded starting & current weight.`
        : gainedKg !== null && gainedKg > 0
          ? `${formatWeightDelta(gainedKg, unit)} of ${displayTarget} logged so far.`
          : `Log weight entries to track toward ${displayTarget}.`,
      achieved,
      progressPct,
      targetDeltaKg: m.kg,
    };
  });

  if (targetKg !== null) {
    const isLossGoal = startingKg !== null && targetKg < startingKg;
    const achieved =
      latestKg !== null &&
      (isLossGoal ? latestKg <= targetKg : latestKg >= targetKg);

    let progressPct = 0;
    if (latestKg !== null && startingKg !== null && targetKg !== startingKg) {
      progressPct = Math.max(
        0,
        Math.min(
          100,
          Math.round(((latestKg - startingKg) / (targetKg - startingKg)) * 100)
        )
      );
    } else if (achieved) {
      progressPct = 100;
    }

    items.push({
      id: 'target-weight',
      title: 'Target weight reached',
      description: achieved
        ? `You hit your target of ${formatWeight(targetKg, unit)}.`
        : `Goal: ${formatWeight(targetKg, unit)}.`,
      achieved,
      progressPct,
    });
  }

  return items;
}

export function getProgressInsights(
  data: BulkLogData,
  unit: WeightUnit,
  todayKey: string = getTodayKey()
): ProgressInsight[] {
  const insights: ProgressInsight[] = [];
  const comparison = getWeeklyComparison(data, todayKey);
  const weightEntries = getSortedWeightEntries(data.records);

  // 1. Weekly weight comparison insight (only when both weeks have data)
  if (comparison.changeKg !== null && comparison.hasReliableComparison) {
    if (comparison.changeKg >= 0.1) {
      insights.push({
        id: 'weekly-weight-up',
        text: `Your average weight increased by ${formatWeightDelta(comparison.changeKg, unit).replace('+', '')} this week compared to last week.`,
        tone: 'positive',
      });
    } else if (comparison.changeKg <= -0.1) {
      insights.push({
        id: 'weekly-weight-down',
        text: `Your average weight was ${formatWeightDelta(Math.abs(comparison.changeKg), unit).replace('+', '')} lower this week than last week.`,
        tone: 'neutral',
      });
    } else {
      insights.push({
        id: 'weekly-weight-stable',
        text: 'Your weekly average weight has remained relatively stable.',
        tone: 'neutral',
      });
    }
  } else if (weightEntries.length >= 4) {
    const recent = weightEntries.slice(-7);
    const first = recent[0];
    const last = recent[recent.length - 1];
    const spanDays = Math.max(1, daysBetween(first.date, last.date));
    if (spanDays >= 3) {
      const diff = last.weightKg - first.weightKg;
      if (Math.abs(diff) < 0.15) {
        insights.push({
          id: 'recent-weight-stable',
          text: 'Your scale weight trend has remained relatively stable across your recent entries.',
          tone: 'neutral',
        });
      } else if (diff > 0) {
        insights.push({
          id: 'recent-weight-up',
          text: `Your recorded scale weight moved up ${formatWeightDelta(diff, unit)} across your last ${recent.length} weigh-ins.`,
          tone: 'positive',
        });
      } else {
        insights.push({
          id: 'recent-weight-down',
          text: `Your recorded scale weight moved ${formatWeightDelta(diff, unit)} across your last ${recent.length} weigh-ins.`,
          tone: 'neutral',
        });
      }
    }
  }

  // 2. Last 7 days meal logging consistency
  const last7Dates = getRangeDates(addDays(todayKey, -6), todayKey);
  const daysWithAnyMeal = last7Dates.filter((d) => {
    const rec = data.records[d];
    return rec && hasAnyMealLogged(rec.meals);
  });

  if (daysWithAnyMeal.length >= 3) {
    const mealCounts = MEAL_CATEGORIES.map((cat) => ({
      cat,
      count: last7Dates.filter((d) => {
        const val = data.records[d]?.meals[cat.key];
        return val !== null && val !== undefined;
      }).length,
    })).sort((a, b) => b.count - a.count);

    const topMeal = mealCounts[0];
    if (topMeal.count >= 3) {
      insights.push({
        id: 'top-meal-consistency',
        text: `You logged ${topMeal.cat.label.toLowerCase()} on ${topMeal.count} of the last 7 days.`,
        tone: topMeal.count >= 5 ? 'positive' : 'neutral',
      });
    }
  }

  // 3. Calorie intake week-over-week comparison (requires >=2 logged days in each week)
  const thisWeekDates = getWeekDates(comparison.thisWeekStart).filter(
    (d) => d <= todayKey
  );
  const prevWeekDates = getWeekDates(comparison.previousWeekStart);

  const thisWeekCals = thisWeekDates
    .map((d) => data.records[d])
    .filter((r): r is DailyRecord => Boolean(r && hasAnyMealLogged(r.meals)))
    .map((r) => getMealTotalCalories(r.meals))
    .filter((c) => c > 0);

  const prevWeekCals = prevWeekDates
    .map((d) => data.records[d])
    .filter((r): r is DailyRecord => Boolean(r && hasAnyMealLogged(r.meals)))
    .map((r) => getMealTotalCalories(r.meals))
    .filter((c) => c > 0);

  if (thisWeekCals.length >= 2 && prevWeekCals.length >= 2) {
    const thisAvgCal =
      thisWeekCals.reduce((a, b) => a + b, 0) / thisWeekCals.length;
    const prevAvgCal =
      prevWeekCals.reduce((a, b) => a + b, 0) / prevWeekCals.length;
    const diff = Math.round(thisAvgCal - prevAvgCal);

    if (diff >= 100) {
      insights.push({
        id: 'calories-higher',
        text: `Your recorded calorie intake was higher this week (+${diff.toLocaleString('en-US')} kcal/day avg) than last week.`,
        tone: 'positive',
      });
    } else if (diff <= -100) {
      insights.push({
        id: 'calories-lower',
        text: `Your recorded calorie intake averaged ${Math.abs(diff).toLocaleString('en-US')} kcal/day less this week than last week.`,
        tone: 'neutral',
      });
    } else {
      insights.push({
        id: 'calories-steady',
        text: 'Your average recorded daily calories are tracking closely to last week.',
        tone: 'neutral',
      });
    }
  }

  // 4. Training + shake check-in summary if active this week
  const trainedThisWeek = last7Dates.filter(
    (d) => data.records[d]?.trainingStatus === 'trained'
  ).length;
  const shakesThisWeek = last7Dates.filter(
    (d) => data.records[d]?.shakeStatus === 'completed'
  ).length;

  if (trainedThisWeek >= 2 || shakesThisWeek >= 3) {
    const parts: string[] = [];
    if (trainedThisWeek > 0) {
      parts.push(
        `${trainedThisWeek} training ${trainedThisWeek === 1 ? 'session' : 'sessions'}`
      );
    }
    if (shakesThisWeek > 0) {
      parts.push(
        `${shakesThisWeek} evening ${shakesThisWeek === 1 ? 'shake' : 'shakes'}`
      );
    }
    insights.push({
      id: 'habits-last7',
      text: `Over the last 7 days you checked in ${parts.join(' and ')}.`,
      tone: 'neutral',
    });
  }

  return insights;
}
