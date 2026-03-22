import { useState, useCallback } from 'react';
import { loadState, saveState, formatDate, getDayPlan } from './storage';
import type { AppState, Task, PinboardItem } from './types';

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function useStore() {
  const [state, setStateRaw] = useState<AppState>(loadState);

  const setState = useCallback((updater: (s: AppState) => AppState) => {
    setStateRaw(prev => {
      const next = updater(prev);
      saveState(next);
      return next;
    });
  }, []);

  // Holding tasks: not yet placed in any day sequence, not completed, not locked to a specific date
  function getHoldingTasks(date: string): Task[] {
    const plan = getDayPlan(state, date);
    const inToday = new Set(plan.sequence);
    // Exclude tasks that appear in ANY other day's sequence (past or future)
    const inOtherDay = new Set<string>();
    for (const [d, p] of Object.entries(state.dayPlans)) {
      if (d !== date) p.sequence.forEach(id => inOtherDay.add(id));
    }
    return state.tasks.filter(t =>
      !t.completed &&
      !inToday.has(t.id) &&
      !inOtherDay.has(t.id) &&
      (!t.lockedDate || t.lockedDate === date)
    );
  }

  function getIncomplete(date: string): Task[] {
    const prevDay = (() => {
      const d = new Date(date + 'T12:00:00');
      d.setDate(d.getDate() - 1);
      return formatDate(d);
    })();
    const realToday = formatDate(new Date());
    if (prevDay >= realToday) return [];
    const todayPlan = getDayPlan(state, date);
    const inToday = new Set(todayPlan.sequence);
    const prevPlan = getDayPlan(state, prevDay);
    return prevPlan.sequence
      .map(id => state.tasks.find(t => t.id === id))
      .filter((t): t is Task => !!t && !t.completed && !inToday.has(t.id));
  }

  function getSequence(date: string): Task[] {
    const plan = getDayPlan(state, date);
    return plan.sequence
      .map(id => state.tasks.find(t => t.id === id))
      .filter((t): t is Task => !!t);
  }

  // Completed tasks: in today's sequence, or locked to today, or created today
  function getCompletedTasks(date: string): Task[] {
    const plan = getDayPlan(state, date);
    const inSequence = new Set(plan.sequence);
    return state.tasks.filter(t =>
      t.completed && (
        inSequence.has(t.id) ||
        t.lockedDate === date ||
        t.createdAt.slice(0, 10) === date
      )
    );
  }

  function addTask(title: string, notes?: string, lockedDate?: string, lockedAt?: string): Task {
    const task: Task = {
      id: uid(),
      title: title.slice(0, 40),
      notes,
      lockedDate,
      lockedAt,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    setState(s => ({ ...s, tasks: [...s.tasks, task] }));
    return task;
  }

  // Insert a task into a sequence in time order (locked tasks sorted by lockedAt, unlocked appended)
  function insertInOrder(seq: string[], taskId: string, tasks: Task[]): string[] {
    const task = tasks.find(t => t.id === taskId);
    const result = [...seq];
    if (task?.lockedAt) {
      const taskTime = new Date(task.lockedAt).getTime();
      const insertAt = result.findIndex(id => {
        const other = tasks.find(t => t.id === id);
        return !!other?.lockedAt && new Date(other.lockedAt).getTime() > taskTime;
      });
      result.splice(insertAt === -1 ? result.length : insertAt, 0, taskId);
    } else {
      result.push(taskId);
    }
    return result;
  }

  function moveToSequence(date: string, taskId: string) {
    setState(s => {
      const dayPlans = Object.fromEntries(
        Object.entries(s.dayPlans).map(([d, p]) => [
          d,
          d === date ? p : { ...p, sequence: p.sequence.filter(id => id !== taskId) },
        ])
      );
      const plan = dayPlans[date] ?? { date, sequence: [] };
      if (plan.sequence.includes(taskId)) return { ...s, dayPlans };
      return {
        ...s,
        dayPlans: { ...dayPlans, [date]: { ...plan, sequence: insertInOrder(plan.sequence, taskId, s.tasks) } },
      };
    });
  }

  function addToSequence(date: string, taskId: string, insertIndex?: number) {
    setState(s => {
      const plan = getDayPlan(s, date);
      if (plan.sequence.includes(taskId)) return s;
      const seq = insertIndex !== undefined
        ? [...plan.sequence.slice(0, insertIndex), taskId, ...plan.sequence.slice(insertIndex)]
        : insertInOrder(plan.sequence, taskId, s.tasks);
      return {
        ...s,
        dayPlans: { ...s.dayPlans, [date]: { ...plan, sequence: seq } },
      };
    });
  }

  function removeFromSequence(date: string, taskId: string) {
    setState(s => {
      const plan = getDayPlan(s, date);
      const seq = plan.sequence.filter(id => id !== taskId);
      const combined = s.combinedSequences?.[date];
      return {
        ...s,
        dayPlans: { ...s.dayPlans, [date]: { ...plan, sequence: seq } },
        combinedSequences: combined
          ? { ...s.combinedSequences, [date]: combined.filter(id => id !== taskId) }
          : s.combinedSequences,
      };
    });
  }

  function reorderSequence(date: string, newOrder: string[]) {
    setState(s => {
      const plan = getDayPlan(s, date);
      // Validate: locked tasks must remain in time order relative to each other
      const lockedInOrder = newOrder
        .map(id => s.tasks.find(t => t.id === id))
        .filter((t): t is Task => !!t?.lockedAt)
        .map(t => new Date(t.lockedAt!).getTime());
      const isSorted = lockedInOrder.every((t, i) => i === 0 || lockedInOrder[i - 1] <= t);
      if (!isSorted) return s; // reject the drag
      return {
        ...s,
        dayPlans: { ...s.dayPlans, [date]: { ...plan, sequence: newOrder } },
      };
    });
  }

  function toggleComplete(taskId: string) {
    setState(s => ({
      ...s,
      tasks: s.tasks.map(t =>
        t.id === taskId ? { ...t, completed: !t.completed } : t
      ),
    }));
  }

  function updateTask(taskId: string, patch: Partial<Pick<Task, 'title' | 'notes' | 'lockedDate' | 'lockedAt'>>) {
    setState(s => ({
      ...s,
      tasks: s.tasks.map(t =>
        t.id === taskId ? { ...t, ...patch, title: (patch.title ?? t.title).slice(0, 40) } : t
      ),
    }));
  }

  function deleteTask(taskId: string) {
    setState(s => ({
      ...s,
      tasks: s.tasks.filter(t => t.id !== taskId),
      dayPlans: Object.fromEntries(
        Object.entries(s.dayPlans).map(([d, p]) => [d, { ...p, sequence: p.sequence.filter(id => id !== taskId) }])
      ),
      combinedSequences: Object.fromEntries(
        Object.entries(s.combinedSequences ?? {}).map(([d, ids]) => [d, ids.filter(id => id !== taskId)])
      ),
    }));
  }

  // Returns combined task+routine IDs for the mixed view, auto-syncing added/removed items
  function getCombinedSequence(date: string, activeRoutineIds: string[]): string[] {
    const plan = getDayPlan(state, date);
    const stored = state.combinedSequences?.[date];
    if (!stored) return [...activeRoutineIds, ...plan.sequence];

    const validSet = new Set([...activeRoutineIds, ...plan.sequence]);
    const filtered = stored.filter(id => validSet.has(id));

    // Re-sort routines within the filtered list to match current global routine order.
    // This ensures that if routines were reordered globally after this sequence was stored,
    // they still appear in the correct relative order (same fix as locked-task validation).
    const routineSet = new Set(activeRoutineIds);
    const routinePositions: number[] = [];
    filtered.forEach((id, i) => { if (routineSet.has(id)) routinePositions.push(i); });
    const routinesInFiltered = activeRoutineIds.filter(id => filtered.includes(id));
    const result = [...filtered];
    routinePositions.forEach((pos, i) => { if (routinesInFiltered[i]) result[pos] = routinesInFiltered[i]; });

    const resultSet = new Set(result);
    const missingRoutines = activeRoutineIds.filter(id => !resultSet.has(id));
    const missingTasks = plan.sequence.filter(id => !resultSet.has(id));
    return [...missingRoutines, ...result, ...missingTasks];
  }

  // Reorder combined sequence — rejects if routine relative order would change (like locked tasks)
  function reorderCombined(date: string, newOrder: string[], activeRoutineIds: string[]) {
    const routineSet = new Set(activeRoutineIds);
    const routinesInNew = newOrder.filter(id => routineSet.has(id));
    // Routine relative order must match activeRoutineIds order
    const expected = activeRoutineIds.filter(id => routinesInNew.includes(id));
    if (routinesInNew.join(',') !== expected.join(',')) return; // reject
    setState(s => ({
      ...s,
      combinedSequences: { ...(s.combinedSequences ?? {}), [date]: newOrder },
    }));
  }

  function getDayNotes(date: string): string {
    return state.dayNotes?.[date] ?? '';
  }

  function setDayNotes(date: string, notes: string) {
    setState(s => ({ ...s, dayNotes: { ...(s.dayNotes ?? {}), [date]: notes } }));
  }

  function getPinboard(): PinboardItem[] {
    return state.pinboard ?? [];
  }

  function addPinboardItem(title: string) {
    const item: PinboardItem = { id: uid(), title: title.slice(0, 40) };
    setState(s => ({ ...s, pinboard: [...(s.pinboard ?? []), item] }));
  }

  function deletePinboardItem(id: string) {
    setState(s => ({ ...s, pinboard: (s.pinboard ?? []).filter(i => i.id !== id) }));
  }

  function reorderPinboard(newOrder: PinboardItem[]) {
    setState(s => ({ ...s, pinboard: newOrder }));
  }

  function updatePinboardItem(id: string, patch: Partial<Pick<PinboardItem, 'title' | 'notes'>>) {
    setState(s => ({
      ...s,
      pinboard: (s.pinboard ?? []).map(i =>
        i.id === id ? { ...i, ...patch, title: (patch.title ?? i.title).slice(0, 40) } : i
      ),
    }));
  }

  return {
    state,
    today: formatDate(new Date()),
    getHoldingTasks,
    getIncomplete,
    getSequence,
    getCompletedTasks,
    getCombinedSequence,
    reorderCombined,
    addTask,
    moveToSequence,
    addToSequence,
    removeFromSequence,
    reorderSequence,
    toggleComplete,
    updateTask,
    deleteTask,
    getDayNotes,
    setDayNotes,
    getPinboard,
    addPinboardItem,
    deletePinboardItem,
    reorderPinboard,
    updatePinboardItem,
  };
}
