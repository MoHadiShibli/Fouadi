// The goals Home offers to start from when there are none: a khatma a month, a juz a week, two
// pages a day, all reading the whole Qur'an. A tap opens the goal sheet already filled, to save or
// change.

import type { GoalPeriod, GoalUnit } from '@/engine/events';

export type QuickGoal = 'khatma' | 'juz' | 'pages';
export const QUICK_GOALS: readonly QuickGoal[] = ['khatma', 'juz', 'pages'];

export const QUICK: Readonly<
  Record<QuickGoal, { portion: 'all' | GoalUnit; count: number; every: GoalPeriod }>
> = {
  khatma: { portion: 'all', count: 1, every: 'month' },
  juz: { portion: 'juz', count: 1, every: 'week' },
  pages: { portion: 'page', count: 2, every: 'day' },
};

export const isQuickGoal = (value: unknown): value is QuickGoal =>
  QUICK_GOALS.includes(value as QuickGoal);
