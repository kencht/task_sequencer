import type { AppState, Task, DayPlan } from './types';

const KEY = 'sequencer_state';

const defaultState: AppState = { tasks: [], dayPlans: {}, dayNotes: {}, pinboard: [], combinedSequences: {} };

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState;
    return JSON.parse(raw) as AppState;
  } catch {
    return defaultState;
  }
}

export function saveState(state: AppState) {
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function getTask(state: AppState, id: string): Task | undefined {
  return state.tasks.find(t => t.id === id);
}

export function getDayPlan(state: AppState, date: string): DayPlan {
  return state.dayPlans[date] ?? { date, sequence: [] };
}

export function formatDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function yesterday(date: string): string {
  const d = new Date(date + 'T12:00:00');
  d.setDate(d.getDate() - 1);
  return formatDate(d);
}
