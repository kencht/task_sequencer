import type { RoutineItem, RoutineState } from './types';

const KEY = 'sequencer_routines';

const defaultState: RoutineState = { items: [] };

export function loadRoutines(): RoutineState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState;
    return JSON.parse(raw) as RoutineState;
  } catch {
    return defaultState;
  }
}

export function saveRoutines(state: RoutineState): void {
  localStorage.setItem(KEY, JSON.stringify(state));
}

function daysBetween(a: string, b: string): number {
  const da = new Date(a + 'T12:00:00').getTime();
  const db = new Date(b + 'T12:00:00').getTime();
  return Math.round((db - da) / 86400000);
}

export function isScheduledFor(item: RoutineItem, date: string): boolean {
  const { schedule } = item;
  if (schedule.type === 'weekly') {
    const dow = new Date(date + 'T12:00:00').getDay();
    return schedule.days.includes(dow);
  } else if (schedule.type === 'interval') {
    const diff = daysBetween(schedule.startDate, date);
    return diff >= 0 && diff % schedule.interval === 0;
  } else {
    return schedule.date === date;
  }
}

export function isActiveFor(item: RoutineItem, date: string): boolean {
  return isScheduledFor(item, date) && !item.skips[date];
}
