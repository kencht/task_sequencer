import { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { RoutineItem, RoutineSchedule } from '../types';
import type { RoutineStore } from '../useRoutineStore';
import './TaskRow.css';
import './RoutinePanel.css';

const DOW_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const DOW_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function scheduleBadge(schedule: RoutineSchedule): string {
  if (schedule.type === 'weekly') {
    if (schedule.days.length === 0) return 'No days';
    const sorted = [...schedule.days].sort();
    if (sorted.join(',') === '1,2,3,4,5') return 'Mon–Fri';
    if (sorted.join(',') === '0,6') return 'Weekends';
    if (sorted.join(',') === '0,1,2,3,4,5,6') return 'Every day';
    return sorted.map(d => DOW_SHORT[d]).join(' ');
  }
  if (schedule.type === 'interval') return `Every ${schedule.interval}d`;
  // once
  const [y, m, d] = schedule.date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function SchedulePanel({
  schedule,
  today,
  onChange,
}: {
  schedule: RoutineSchedule;
  today: string;
  onChange: (s: RoutineSchedule) => void;
}) {
  return (
    <div className="schedule-panel" onClick={e => e.stopPropagation()}>
      <div className="schedule-type-row">
        <button
          className={`schedule-type-btn ${schedule.type === 'weekly' ? 'active' : ''}`}
          onClick={() => onChange({ type: 'weekly', days: schedule.type === 'weekly' ? schedule.days : [] })}
        >Weekly</button>
        <button
          className={`schedule-type-btn ${schedule.type === 'interval' ? 'active' : ''}`}
          onClick={() => onChange({
            type: 'interval',
            interval: schedule.type === 'interval' ? schedule.interval : 1,
            startDate: schedule.type === 'interval' ? schedule.startDate : today,
          })}
        >Interval</button>
        <button
          className={`schedule-type-btn ${schedule.type === 'once' ? 'active' : ''}`}
          onClick={() => onChange({ type: 'once', date: schedule.type === 'once' ? schedule.date : today })}
        >Once</button>
      </div>
      {schedule.type === 'weekly' && (
        <div className="schedule-dow-row">
          {DOW_LABELS.map((label, i) => (
            <button
              key={i}
              className={`schedule-dow-btn ${schedule.days.includes(i) ? 'active' : ''}`}
              onClick={() => {
                const days = schedule.days.includes(i)
                  ? schedule.days.filter(d => d !== i)
                  : [...schedule.days, i].sort();
                onChange({ type: 'weekly', days });
              }}
            >{label}</button>
          ))}
        </div>
      )}
      {schedule.type === 'interval' && (
        <div className="schedule-interval-row">
          <span className="schedule-interval-label">Every</span>
          <input
            type="number"
            className="lock-panel-input schedule-n-input"
            min={1}
            value={schedule.interval}
            onChange={e => onChange({ type: 'interval', interval: Math.max(1, parseInt(e.target.value) || 1), startDate: schedule.startDate })}
          />
          <span className="schedule-interval-label">days from</span>
          <input
            type="date"
            className="lock-panel-input"
            value={schedule.startDate}
            onChange={e => onChange({ type: 'interval', interval: schedule.interval, startDate: e.target.value })}
          />
        </div>
      )}
      {schedule.type === 'once' && (
        <div className="schedule-interval-row">
          <span className="schedule-interval-label">On</span>
          <input
            type="date"
            className="lock-panel-input"
            value={schedule.date}
            onChange={e => onChange({ type: 'once', date: e.target.value })}
          />
        </div>
      )}
    </div>
  );
}

interface RoutineRowProps {
  item: RoutineItem;
  date: string;
  today: string;
  store: RoutineStore;
  completable?: boolean;
  dragHandle?: React.ReactNode;
  onSkip?: () => void;
  onDelete?: () => void;
  wrapClassName?: string;
}

export function RoutineRow({ item, date, today, store, completable, dragHandle, onSkip, onDelete, wrapClassName }: RoutineRowProps) {
  const [expanded, setExpanded] = useState(false);
  const [notesDraft, setNotesDraft] = useState(item.notes ?? '');
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [titleDraft, setTitleDraft] = useState(item.title);
  const [schedDraft, setSchedDraft] = useState<RoutineSchedule>(item.schedule);

  const completed = !!item.completions[date];
  const hasNotes = !!item.notes?.trim();

  function openEdit(e: React.MouseEvent) {
    e.stopPropagation();
    setTitleDraft(item.title);
    setSchedDraft(item.schedule);
    setNotesDraft(item.notes ?? '');
    setEditOpen(v => !v);
    setConfirmDelete(false);
    setExpanded(false);
  }

  function saveEdit(e: React.MouseEvent) {
    e.stopPropagation();
    if (!titleDraft.trim()) return;
    store.updateRoutine(item.id, {
      title: titleDraft.trim(),
      notes: notesDraft.trim() || undefined,
      schedule: schedDraft,
    });
    setEditOpen(false);
  }

  return (
    <div className={`task-row-wrap ${completed && completable ? 'completed' : ''} ${wrapClassName ?? ''}`}>
      <div
        className="task-row"
        onClick={() => { if (!editOpen && !confirmDelete && hasNotes) setExpanded(v => !v); }}
        style={hasNotes && !editOpen ? { cursor: 'pointer' } : undefined}
      >
        {dragHandle && <span className="drag-handle" onClick={e => e.stopPropagation()}>{dragHandle}</span>}
        <button
          className="tick-btn"
          style={!completable ? { opacity: 0.25, cursor: 'default' } : undefined}
          onClick={e => { e.stopPropagation(); if (completable) store.toggleCompletion(item.id, date); }}
          aria-label="toggle complete"
        >
          <span className={`tick ${completed && completable ? 'ticked' : ''}`} />
        </button>
        <span className="task-title-group">
          <span className="task-title">{item.title}</span>
          <span className={`schedule-badge ${store.isScheduledFor(item, date) ? 'schedule-badge-active' : 'schedule-badge-inactive'}`}>
            {scheduleBadge(item.schedule)}
          </span>
        </span>
        {hasNotes && !editOpen && (
          <span className="notes-indicator">{expanded ? '▲' : '▼'}</span>
        )}
        <button
          className={`row-action-btn schedule-edit-btn ${editOpen ? 'active' : ''}`}
          onClick={openEdit}
          title="Edit routine"
        >✎</button>
        {onSkip && (
          <button
            className="row-action-btn remove-btn"
            onClick={e => { e.stopPropagation(); onSkip(); }}
            title="Skip today"
          >×</button>
        )}
        {onDelete && (
          <button
            className="row-action-btn remove-btn"
            onClick={e => { e.stopPropagation(); setConfirmDelete(v => !v); setEditOpen(false); }}
            title="Delete routine"
          >×</button>
        )}
      </div>

      {editOpen && (
        <div className="routine-edit-panel" onClick={e => e.stopPropagation()}>
          <input
            className="routine-title-input"
            value={titleDraft}
            maxLength={40}
            autoFocus
            placeholder="Routine title"
            onChange={e => setTitleDraft(e.target.value)}
          />
          <SchedulePanel schedule={schedDraft} today={today} onChange={setSchedDraft} />
          <textarea
            className="task-notes-edit routine-notes-input"
            value={notesDraft}
            rows={2}
            placeholder="Notes..."
            onChange={e => setNotesDraft(e.target.value)}
            onClick={e => e.stopPropagation()}
          />
          <div className="routine-edit-actions">
            <button className="lock-panel-btn lock-panel-save" onClick={saveEdit} disabled={!titleDraft.trim()}>Save</button>
            <button className="lock-panel-btn" onClick={e => { e.stopPropagation(); setEditOpen(false); }}>Cancel</button>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="routine-confirm-band" onClick={e => e.stopPropagation()}>
          <span className="routine-confirm-text">Delete this routine?</span>
          <button className="lock-panel-btn lock-panel-clear" onClick={e => { e.stopPropagation(); onDelete!(); }}>Delete</button>
          <button className="lock-panel-btn" onClick={e => { e.stopPropagation(); setConfirmDelete(false); }}>Cancel</button>
        </div>
      )}

      {expanded && !editOpen && hasNotes && (
        <div className="task-notes-wrap">
          <div className="task-notes">{item.notes}</div>
        </div>
      )}
    </div>
  );
}

export function SortableRoutineRow(props: RoutineRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: props.item.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  const handle = <span {...attributes} {...listeners}>⠿</span>;
  return (
    <div ref={setNodeRef} style={style}>
      <RoutineRow {...props} dragHandle={handle} />
    </div>
  );
}

function AddRoutineForm({ today, store, onDone }: { today: string; store: RoutineStore; onDone: () => void }) {
  const [title, setTitle] = useState('');
  const [schedule, setSchedule] = useState<RoutineSchedule>({ type: 'weekly', days: [] });
  const [notes, setNotes] = useState('');

  function submit() {
    if (!title.trim()) return;
    store.addRoutine(title.trim(), schedule, notes.trim() || undefined);
    onDone();
  }

  return (
    <div className="routine-edit-panel routine-add-form">
      <input
        className="routine-title-input"
        value={title}
        maxLength={40}
        autoFocus
        placeholder="Routine title"
        onChange={e => setTitle(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') submit(); if (e.key === 'Escape') onDone(); }}
      />
      <SchedulePanel schedule={schedule} today={today} onChange={setSchedule} />
      <textarea
        className="task-notes-edit routine-notes-input"
        value={notes}
        rows={2}
        placeholder="Notes (optional)"
        onChange={e => setNotes(e.target.value)}
      />
      <div className="routine-edit-actions">
        <button className="lock-panel-btn lock-panel-save" onClick={submit} disabled={!title.trim()}>Add</button>
        <button className="lock-panel-btn" onClick={onDone}>Cancel</button>
      </div>
    </div>
  );
}

// Shared controls rendered in holding-panel area for both focus and timeline routine views
export function RoutineControls({ today, store }: { today: string; store: RoutineStore }) {
  const [showAdd, setShowAdd] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [activeDrag, setActiveDrag] = useState<RoutineItem | null>(null);
  const sensors = useSensors(useSensor(PointerSensor));
  const { state } = store;

  function handleDragStart({ active }: DragStartEvent) {
    setActiveDrag(state.items.find(i => i.id === active.id) ?? null);
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    setActiveDrag(null);
    if (!over || active.id === over.id) return;
    const oldIdx = state.items.findIndex(i => i.id === active.id);
    const newIdx = state.items.findIndex(i => i.id === over.id);
    store.reorderRoutines(arrayMove(state.items, oldIdx, newIdx));
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="section-label">
        Routines
        <button
          className="add-btn"
          onClick={() => { setShowAdd(v => !v); setShowEdit(false); }}
        >+ New</button>
        <button
          className={`add-btn ${showEdit ? 'active-btn' : ''}`}
          onClick={() => { setShowEdit(v => !v); setShowAdd(false); }}
        >Edit existing</button>
      </div>

      {showAdd && (
        <AddRoutineForm today={today} store={store} onDone={() => setShowAdd(false)} />
      )}

      {showEdit && (
        <SortableContext items={state.items.map(i => i.id)} strategy={verticalListSortingStrategy}>
          {state.items.length === 0 && <div className="empty-hint">No routines yet</div>}
          {state.items.map(item => (
            <SortableRoutineRow
              key={item.id}
              item={item}
              date={today}
              today={today}
              store={store}
              onDelete={() => store.deleteRoutine(item.id)}
            />
          ))}
        </SortableContext>
      )}

      <DragOverlay>
        {activeDrag && (
          <div className="drag-overlay-row">
            <span className="drag-overlay-handle">⠿</span>
            <span className="drag-overlay-title">{activeDrag.title}</span>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

interface Props {
  date: string;
  today: string;
  routineStore: RoutineStore;
}

export function RoutinePanel({ date, today, routineStore }: Props) {
  const [activeDrag, setActiveDrag] = useState<RoutineItem | null>(null);
  const sensors = useSensors(useSensor(PointerSensor));
  const { state } = routineStore;
  const todayItems = state.items.filter(i => routineStore.isActiveFor(i, date));

  function handleDragStart({ active }: DragStartEvent) {
    setActiveDrag(state.items.find(i => i.id === active.id) ?? null);
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    setActiveDrag(null);
    if (!over || active.id === over.id) return;
    const oldIdx = state.items.findIndex(i => i.id === active.id);
    const newIdx = state.items.findIndex(i => i.id === over.id);
    routineStore.reorderRoutines(arrayMove(state.items, oldIdx, newIdx));
  }

  return (
    <>
      <div className="holding-panel">
        <RoutineControls today={today} store={routineStore} />
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="scroll-container">
          <section className="section" style={{ paddingTop: '12px' }}>
            <div className="section-label">Today</div>
            <SortableContext items={todayItems.map(i => i.id)} strategy={verticalListSortingStrategy}>
              {todayItems.map(item => (
                <SortableRoutineRow
                  key={item.id}
                  item={item}
                  date={date}
                  today={today}
                  store={routineStore}
                  completable
                  onSkip={() => routineStore.skipOccurrence(item.id, date)}
                />
              ))}
            </SortableContext>
            {todayItems.length === 0 && (
              <div className="empty-hint">No routines scheduled for today</div>
            )}
          </section>
        </div>

        <DragOverlay>
          {activeDrag && (
            <div className="drag-overlay-row">
              <span className="drag-overlay-handle">⠿</span>
              <span className="drag-overlay-title">{activeDrag.title}</span>
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </>
  );
}
