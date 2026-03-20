# Sequencer — Claude.md

A productivity app for ordering your day as a sequence of tasks. Built with React + Vite + TypeScript. All state persisted in localStorage. No backend.

---

## Stack

- **React 18** + **TypeScript** + **Vite 8**
- **@dnd-kit** for drag-and-drop (`@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`)
- **JetBrains Mono** (Google Fonts) as the sole typeface
- **localStorage** for persistence (key: `sequencer_state`)

---

## Project Structure

```
src/
  types.ts              — Data interfaces
  storage.ts            — localStorage load/save, date helpers
  useStore.ts           — All state management (single hook)
  App.tsx               — Root layout and orchestration
  App.css               — Global layout, sections, bottom bar
  components/
    TaskRow.tsx/.css    — Task row (used everywhere)
    SequenceArea.tsx/.css — Drag-sortable sequence
    AddTaskModal.tsx/.css — New task creation modal
    Pinboard.tsx/.css   — Pinboard panel (persistent items)
```

---

## Data Model

### `Task`
```ts
interface Task {
  id: string;
  title: string;       // max 40 chars
  notes?: string;
  lockedAt?: string;   // ISO datetime — locked to specific time
  lockedDate?: string; // YYYY-MM-DD — locked to specific date
  completed: boolean;
  createdAt: string;   // ISO datetime
}
```

### `DayPlan`
```ts
interface DayPlan {
  date: string;        // YYYY-MM-DD
  sequence: string[];  // ordered task IDs
}
```

### `PinboardItem`
```ts
interface PinboardItem {
  id: string;
  title: string;       // max 40 chars
  notes?: string;
}
```

### `AppState`
```ts
interface AppState {
  tasks: Task[];
  dayPlans: { [date: string]: DayPlan };
  dayNotes: { [date: string]: string };
  pinboard: PinboardItem[];
}
```

---

## State Management — `useStore()`

Single hook that returns all state and mutations. Every mutation auto-saves to localStorage.

### Derived queries
| Function | Returns |
|---|---|
| `getHoldingTasks(date)` | Unsequenced, incomplete tasks available for that date |
| `getIncomplete(date)` | Incomplete tasks from previous day (only if prev day is in the past) |
| `getSequence(date)` | All tasks in a day's sequence, in order |
| `getCompletedTasks(date)` | Completed tasks associated with a date |
| `getDayNotes(date)` | Notes string for a specific day |
| `getPinboard()` | All pinboard items |

### Mutations
| Function | Description |
|---|---|
| `addTask(title, notes?, lockedDate?, lockedAt?)` | Creates task, returns it |
| `addToSequence(date, taskId, insertIndex?)` | Adds task to a day's sequence; locked tasks auto-sorted by time |
| `moveToSequence(date, taskId)` | Moves task from any past sequence to this day |
| `removeFromSequence(date, taskId)` | Returns task to holding |
| `reorderSequence(date, newOrder)` | Drag-reorder; rejects if locked task time-order would be violated |
| `toggleComplete(taskId)` | Toggle completed state |
| `updateTask(taskId, patch)` | Partial update: title, notes, lockedDate, lockedAt |
| `deleteTask(taskId)` | Permanently delete, removed from all sequences |
| `setDayNotes(date, notes)` | Save per-day notes |
| `addPinboardItem(title)` | Add new pinboard item |
| `deletePinboardItem(id)` | Delete pinboard item |
| `reorderPinboard(newOrder)` | Drag-reorder pinboard |
| `updatePinboardItem(id, patch)` | Partial update: title, notes |

### Key business rules
- A task can only exist in **one day's sequence at a time**
- **Locked tasks** must remain in **chronological order** — drag reorders that violate this are rejected
- When adding a locked task via `addToSequence`, it is **auto-inserted** at the correct time position
- `getIncomplete` only fires for dates where **yesterday < real today** — navigating to a future date does not surface today's incomplete tasks
- `getHoldingTasks` excludes tasks in any past sequence and tasks locked to a different date

---

## Components

### `<TaskRow>`

The core reusable row. Used in Incomplete, Tasks, Sequence, and Done sections.

```ts
interface Props {
  task: Task;
  onToggle: () => void;
  onAddToSequence?: () => void;     // shows → button
  showAdd?: boolean;
  dim?: boolean;                    // incomplete tasks
  dragHandle?: React.ReactNode;
  onRemove?: () => void;            // × removes from sequence
  onDelete?: () => void;            // × deletes task entirely
  onUpdateNotes?: (notes) => void;  // enables inline notes editing
  onUpdateLock?: (lockedDate, lockedAt) => void;  // enables ⏱ lock panel
}
```

**Behaviours:**
- Click row → expand/collapse notes (if `onUpdateNotes` provided or notes exist)
- `onUpdateNotes` → editable textarea, saves on blur
- `onUpdateLock` → shows ⏱ button → inline lock panel (date + time + Now + Set + Clear)
- Lock badge shown right of title when `task.lockedAt` is set
- Locked tasks (with `lockedDate`) suppress the → button in Incomplete section

---

### `<SequenceArea>`

Drag-and-drop sequence list for a single day.

```ts
interface Props {
  date: string;
  sequence: Task[];
  store: ReturnType<typeof useStore>;
}
```

Handles: drag via `@dnd-kit`, locked-task order validation, passes `onUpdateNotes` and `onUpdateLock` to each row.

---

### `<AddTaskModal>`

Modal for creating a new task.

```ts
interface Props {
  today: string;   // YYYY-MM-DD of current view (used as min date)
  onClose: () => void;
  onAdd: (title, notes?, lockedDate?, lockedAt?) => void;
}
```

Fields: title (max 40), notes (optional), lock date + time (optional), Now button. Lock date + time are both required together — time alone is blocked. If locked to `viewDate`, task is auto-added to that day's sequence.

---

### `<Pinboard>`

Shared (not per-day) list of reorderable items. No completion state.

```ts
type Props = {
  items: PinboardItem[];
  onReorder: (items) => void;
  onDelete: (id) => void;
  onAdd: (title) => void;
  onUpdate: (id, patch) => void;
}
```

Each item: drag handle, double-click title to edit inline, ▼ to expand notes textarea, × to delete. Add new item by typing in bottom input + Enter.

---

## Design System

### Layout
- App shell: **560px fixed width**, centered, `1.5px solid #000` border
- Body padding: `32px 16px 80px`
- Section margin: `22px` bottom
- Task/pin row: `42px` min-height, `9px 12px` padding, `3px` gap between rows

### Borders
- **All borders: `1.5px solid #000`** (no grey, no rounded corners anywhere)
- Expanded panels (notes, lock) share the row border with `border-top: none`
- Modal has `4px 4px 0 #000` box-shadow (hard shadow)

### Typography
- **Font:** `'JetBrains Mono', monospace` everywhere
- Header date: `18px`, weight `700`
- Section labels: `13px`, weight `700`, uppercase, `letter-spacing: 1px`
- Task/pin titles: `13px`, weight `500`
- Notes/inputs: `12px`
- Action buttons / labels: `11–12px`, weight `600–700`

### Colour palette
| Name | Hex | Usage |
|---|---|---|
| Black | `#000` | All borders, primary text, most buttons |
| Dark | `#111827` | Body text, active button bg |
| Blue | `#0077BB` | Today button, lock badge text |
| Blue light | `#e8f4fb` | Lock badge background |
| Cyan | `#33BBEE` | Notes ▼ indicator, ⏱ clock button |
| Teal | `#009988` | Tick (completed), submit/save buttons, Done label |
| Teal dark | `#007766` | Teal hover |
| Orange | `#EE7733` | Incomplete section label, lock hint |
| Red | `#CC3311` | Delete button hover, Clear button |
| White | `#fff` | All backgrounds |
| Hover bg | `#f5f5f5` | Standard button hover |

### Interactive states
- Completed tasks: `opacity: 0.45`, title `text-decoration: line-through`
- Dragging item: `opacity: 0.5`
- Active bottom tab: `background: #111827; color: #fff`
- Disabled inputs/buttons: `opacity: 0.3`

### Tick / Checkbox
- Square, `16×16px`, `1.5px solid #000`
- Checked: `background: #009988`, white CSS-drawn checkmark via `::after`

---

## App Sections (top → bottom)

1. **Header** — date title + ‹ nav + Today (blue, wider) + › nav
2. **Incomplete** — tasks from previous day not yet done; orange label; → moves (locked tasks can't be moved)
3. **Tasks** — holding pool; `+ New` button; × to delete
4. **Sequence** — drag-sortable; ⏱ lock + notes expand on each row; Hide/Show completed toggle below if any done
5. **Bottom bar** — Notes + Pinboard toggle buttons (invert on active)
6. **Notes panel** — per-day textarea (toggled)
7. **Pinboard panel** — shared across days, drag-sortable (toggled)

---

## Date Utilities (storage.ts)

```ts
formatDate(d: Date): string      // → "YYYY-MM-DD"
yesterday(date: string): string  // → "YYYY-MM-DD" of day before
getDayPlan(state, date): DayPlan // returns plan or empty {date, sequence:[]}
```

Dates are always handled as `YYYY-MM-DD` strings. Never use `new Date(dateStr)` without the `T12:00:00` suffix — avoids timezone off-by-one.

---

## Dev

```bash
npm run dev      # start dev server (localhost:5173)
npm run build    # type-check + build
npm run preview  # preview production build
```
