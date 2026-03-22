export interface Task {
  id: string;
  title: string; // max 40 chars
  notes?: string;
  lockedAt?: string; // ISO datetime string if locked to a specific time
  lockedDate?: string; // YYYY-MM-DD if locked to a specific date
  completed: boolean;
  createdAt: string;
}

export interface DayPlan {
  date: string; // YYYY-MM-DD
  sequence: string[]; // ordered task IDs for that day's sequence
}

export interface AppState {
  tasks: Task[];
  dayPlans: { [date: string]: DayPlan };
  dayNotes: { [date: string]: string };
  pinboard: PinboardItem[];
  combinedSequences: { [date: string]: string[] }; // task + routine IDs for mixed view
}

export interface PinboardItem {
  id: string;
  title: string; // max 40 chars
  notes?: string;
}

export type RoutineSchedule =
  | { type: 'weekly'; days: number[] }
  | { type: 'interval'; interval: number; startDate: string }
  | { type: 'once'; date: string };

export interface RoutineItem {
  id: string;
  title: string; // max 40 chars
  notes?: string;
  schedule: RoutineSchedule;
  completions: { [dateStr: string]: boolean };
  skips: { [dateStr: string]: boolean };
  createdAt: string;
}

export interface RoutineState {
  items: RoutineItem[];
}
