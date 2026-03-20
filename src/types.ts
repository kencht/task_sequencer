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
}

export interface PinboardItem {
  id: string;
  title: string; // max 40 chars
  notes?: string;
}
