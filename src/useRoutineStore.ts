import { useState } from 'react';
import type { RoutineItem, RoutineSchedule, RoutineState } from './types';
import { loadRoutines, saveRoutines, isScheduledFor, isActiveFor } from './routineStorage';

function uid(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function useRoutineStore() {
  const [state, setState] = useState<RoutineState>(loadRoutines);

  function update(next: RoutineState) {
    setState(next);
    saveRoutines(next);
  }

  return {
    state,
    isScheduledFor: (item: RoutineItem, date: string) => isScheduledFor(item, date),
    isActiveFor: (item: RoutineItem, date: string) => isActiveFor(item, date),

    addRoutine(title: string, schedule: RoutineSchedule, notes?: string): RoutineItem {
      const item: RoutineItem = {
        id: uid(),
        title: title.slice(0, 40),
        notes,
        schedule,
        completions: {},
        skips: {},
        createdAt: new Date().toISOString(),
      };
      update({ ...state, items: [...state.items, item] });
      return item;
    },

    deleteRoutine(id: string) {
      update({ ...state, items: state.items.filter(i => i.id !== id) });
    },

    updateRoutine(id: string, patch: Partial<Pick<RoutineItem, 'title' | 'notes' | 'schedule'>>) {
      update({
        ...state,
        items: state.items.map(i => i.id === id ? { ...i, ...patch, title: patch.title ? patch.title.slice(0, 40) : i.title } : i),
      });
    },

    reorderRoutines(newOrder: RoutineItem[]) {
      update({ ...state, items: newOrder });
    },

    toggleCompletion(id: string, date: string) {
      update({
        ...state,
        items: state.items.map(i => {
          if (i.id !== id) return i;
          const completions = { ...i.completions, [date]: !i.completions[date] };
          if (!completions[date]) delete completions[date];
          return { ...i, completions };
        }),
      });
    },

    skipOccurrence(id: string, date: string) {
      update({
        ...state,
        items: state.items.map(i =>
          i.id === id ? { ...i, skips: { ...i.skips, [date]: true } } : i
        ),
      });
    },

    unskipOccurrence(id: string, date: string) {
      update({
        ...state,
        items: state.items.map(i => {
          if (i.id !== id) return i;
          const skips = { ...i.skips };
          delete skips[date];
          return { ...i, skips };
        }),
      });
    },
  };
}

export type RoutineStore = ReturnType<typeof useRoutineStore>;
