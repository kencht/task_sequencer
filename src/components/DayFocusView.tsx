import { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
} from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import type { useStore } from '../useStore';
import type { useRoutineStore } from '../useRoutineStore';
import { TaskRow } from './TaskRow';
import { HoldingTaskRow } from './HoldingTaskRow';
import { SequenceArea } from './SequenceArea';
import { CombinedSequenceArea } from './CombinedSequenceArea';
import { AddTaskModal } from './AddTaskModal';
import { Pinboard } from './Pinboard';
import { RoutinePanel } from './RoutinePanel';

function formatDisplayDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}

function offsetDate(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

interface Props {
  store: ReturnType<typeof useStore>;
  routineStore: ReturnType<typeof useRoutineStore>;
  routineMode: boolean;
  onToggleRoutine: () => void;
  onSwitchView: () => void;
}

export function DayFocusView({ store, routineStore, routineMode, onToggleRoutine, onSwitchView }: Props) {
  const [viewDate, setViewDate] = useState(store.today);
  const [showAddModal, setShowAddModal] = useState(false);
  const [hideCompleted, setHideCompleted] = useState(false);
  const [mixedView, setMixedView] = useState(false);
  const [activePanel, setActivePanel] = useState<'notes' | 'pinboard' | null>(null);
  const [activeDragItem, setActiveDragItem] = useState<{ title: string } | null>(null);

  const holdingTasks = store.getHoldingTasks(viewDate);
  const incomplete = store.getIncomplete(viewDate);
  const sequence = store.getSequence(viewDate);
  const displaySequence = hideCompleted ? sequence.filter(t => !t.completed) : sequence;

  const activeRoutineIds = routineStore.state.items
    .filter(i => routineStore.isActiveFor(i, viewDate))
    .map(i => i.id);
  const combinedIds = store.getCombinedSequence(viewDate, activeRoutineIds);

  const sensors = useSensors(useSensor(PointerSensor));

  function onDragStart({ active }: DragStartEvent) {
    const id = active.id as string;
    const task = store.state.tasks.find(t => t.id === id);
    const routine = routineStore.state.items.find(i => i.id === id);
    setActiveDragItem(task ?? routine ?? null);
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    setActiveDragItem(null);
    if (!over || active.id === over.id) return;
    if (mixedView) {
      const oldIdx = combinedIds.indexOf(active.id as string);
      const newIdx = combinedIds.indexOf(over.id as string);
      if (oldIdx !== -1 && newIdx !== -1) {
        store.reorderCombined(viewDate, arrayMove(combinedIds, oldIdx, newIdx), activeRoutineIds);
      }
    } else {
      const seq = store.getSequence(viewDate);
      const oldIndex = seq.findIndex(t => t.id === active.id);
      const newIndex = seq.findIndex(t => t.id === over.id);
      if (oldIndex !== -1 && newIndex !== -1) {
        store.reorderSequence(viewDate, arrayMove(seq, oldIndex, newIndex).map(t => t.id));
      }
    }
  }

  const header = (
    <div className="top-bar day-focus-header">
      <button className="nav-btn" onClick={() => setViewDate(d => offsetDate(d, -1))}>‹</button>
      <span className="date-title">{formatDisplayDate(viewDate)}</span>
      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
        {viewDate !== store.today && (
          <button className="today-btn" onClick={() => setViewDate(store.today)}>Today</button>
        )}
        <button className="nav-btn" onClick={() => setViewDate(d => offsetDate(d, 1))}>›</button>
        <button className="top-bar-btn" onClick={onSwitchView}>Timeline</button>
      </div>
    </div>
  );

  const bottomBar = (
    <>
      <div className="bottom-bar">
        <button
          className={`bottom-btn ${activePanel === 'notes' ? 'active' : ''}`}
          onClick={() => setActivePanel(p => p === 'notes' ? null : 'notes')}
        >Notes</button>
        <button
          className={`bottom-btn ${activePanel === 'pinboard' ? 'active' : ''}`}
          onClick={() => setActivePanel(p => p === 'pinboard' ? null : 'pinboard')}
        >Pinboard</button>
        <button
          className={`bottom-btn ${routineMode ? 'active' : ''}`}
          onClick={() => { onToggleRoutine(); setActivePanel(null); }}
        >Routine</button>
      </div>

      {activePanel === 'notes' && (
        <div className="panel-wrap">
          <textarea
            className="day-notes-area"
            value={store.getDayNotes(viewDate)}
            placeholder="Day notes..."
            onChange={e => store.setDayNotes(viewDate, e.target.value)}
            rows={5}
          />
        </div>
      )}

      {activePanel === 'pinboard' && (
        <div className="panel-wrap">
          <Pinboard
            items={store.getPinboard()}
            onReorder={store.reorderPinboard}
            onDelete={store.deletePinboardItem}
            onAdd={store.addPinboardItem}
            onUpdate={store.updatePinboardItem}
          />
        </div>
      )}
    </>
  );

  // Routine mode: no task DndContext, routine panel manages its own drag
  if (routineMode) {
    return (
      <div className="app-shell">
        {header}
        <RoutinePanel date={viewDate} today={store.today} routineStore={routineStore} />
        {bottomBar}
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      <div className="app-shell">
        {header}

        <div className="holding-panel">
          <div className="section-label">
            Tasks
            <button className="add-btn" onClick={() => setShowAddModal(true)}>+ New</button>
          </div>
          {holdingTasks.length === 0 && <div className="empty-hint">No unassigned tasks</div>}
          {holdingTasks.map(task => (
            <HoldingTaskRow
              key={task.id}
              task={task}
              today={store.today}
              onToggle={() => store.toggleComplete(task.id)}
              onDelete={() => store.deleteTask(task.id)}
              onSendToday={() => store.addToSequence(viewDate, task.id)}
              onAssignDay={(date) => store.addToSequence(date, task.id)}
              onUpdateNotes={notes => store.updateTask(task.id, { notes })}
            />
          ))}
        </div>

        <div className="scroll-container">
          {incomplete.length > 0 && (
            <section className="section yesterday-section" style={{ paddingTop: '12px' }}>
              <div className="section-label">Incomplete</div>
              {incomplete.map(task => (
                <TaskRow
                  key={task.id}
                  task={task}
                  onToggle={() => store.toggleComplete(task.id)}
                  onAddToSequence={task.lockedDate ? undefined : () => store.moveToSequence(viewDate, task.id)}
                  showAdd
                  dim
                />
              ))}
            </section>
          )}

          <section className="section sequence-section" style={{ paddingTop: incomplete.length > 0 ? 0 : '12px' }}>
            {mixedView ? (
              <CombinedSequenceArea
                date={viewDate}
                today={store.today}
                combinedIds={combinedIds}
                store={store}
                routineStore={routineStore}
              />
            ) : (
              <SequenceArea date={viewDate} sequence={displaySequence} store={store} />
            )}
            <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
              <button className="hide-completed-btn" onClick={() => setMixedView(v => !v)}>
                {mixedView ? 'Hide routines' : 'Show routines'}
              </button>
              {!mixedView && sequence.some(t => t.completed) && (
                <button className="hide-completed-btn" onClick={() => setHideCompleted(v => !v)}>
                  {hideCompleted ? 'Show completed' : 'Hide completed'}
                </button>
              )}
            </div>
          </section>
        </div>

        {bottomBar}

        {showAddModal && (
          <AddTaskModal
            targetDate={viewDate}
            onClose={() => setShowAddModal(false)}
            onAdd={(title, notes, lockedDate, lockedAt) => {
              const task = store.addTask(title, notes, lockedDate, lockedAt);
              if (lockedDate) {
                store.addToSequence(lockedDate, task.id);
              }
              setShowAddModal(false);
            }}
          />
        )}
      </div>

      <DragOverlay>
        {activeDragItem && (
          <div className="drag-overlay-row">
            <span className="drag-overlay-handle">⠿</span>
            <span className="drag-overlay-title">{activeDragItem.title}</span>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
