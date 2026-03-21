import { useState, useMemo, useRef, useEffect } from 'react';
import {
  DndContext,
  DragOverlay,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragOverEvent,
  type DragEndEvent,
} from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { useStore } from './useStore';
import { useRoutineStore } from './useRoutineStore';
import { AddTaskModal } from './components/AddTaskModal';
import { Pinboard } from './components/Pinboard';
import { DaySection } from './components/DaySection';
import { HoldingTaskRow } from './components/HoldingTaskRow';
import { DayFocusView } from './components/DayFocusView';
import { RoutineControls } from './components/RoutinePanel';
import { RoutineTimeline } from './components/RoutineTimeline';
import type { Task } from './types';
import './App.css';

function generateDates(today: string): string[] {
  const [y, m, d] = today.split('-').map(Number);
  const base = new Date(y, m - 1, d);
  const dates: string[] = [];
  for (let i = 0; i <= 21; i++) {
    const dt = new Date(base);
    dt.setDate(base.getDate() + i);
    const iso = dt.toISOString().slice(0, 10);
    dates.push(iso);
  }
  return dates;
}

export default function App() {
  const store = useStore();
  const routineStore = useRoutineStore();
  const today = store.today;

  const [view, setView] = useState<'timeline' | 'focus'>('focus');
  const [routineMode, setRoutineMode] = useState(false);
  const [hideWeekends, setHideWeekends] = useState(false);
  const [hideCompleted, setHideCompleted] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [addModalDate, setAddModalDate] = useState<string | null>(null);
  const [activePanel, setActivePanel] = useState<'notes' | 'pinboard' | null>(null);

  // Drag state (tasks only, not used in routine mode)
  const [activeDragTask, setActiveDragTask] = useState<Task | null>(null);
  const [activeDragType, setActiveDragType] = useState<'holding' | 'sequence' | null>(null);
  const [dropTarget, setDropTarget] = useState<{ date: string; overId: string } | null>(null);

  const holdingTasks = store.getHoldingTasks(today);
  const todayRef = useRef<HTMLDivElement | null>(null);

  const allDates = useMemo(() => generateDates(today), [today]);

  const dates = useMemo(() => {
    if (!hideWeekends) return allDates;
    return allDates.filter(dateStr => {
      const [y, m, d] = dateStr.split('-').map(Number);
      const day = new Date(y, m - 1, d).getDay();
      return day !== 0 && day !== 6;
    });
  }, [allDates, hideWeekends]);

  useEffect(() => {
    if (view === 'timeline') {
      todayRef.current?.scrollIntoView({ behavior: 'instant', block: 'start' });
    }
  }, [view]);

  const sensors = useSensors(useSensor(PointerSensor));

  if (view === 'focus') {
    return (
      <DayFocusView
        store={store}
        routineStore={routineStore}
        routineMode={routineMode}
        onToggleRoutine={() => setRoutineMode(v => !v)}
        onSwitchView={() => setView('timeline')}
      />
    );
  }

  function onDragStart({ active }: DragStartEvent) {
    const data = active.data.current as { type: string; date?: string } | undefined;
    const task = store.state.tasks.find(t => t.id === active.id as string) ?? null;
    setActiveDragTask(task);
    setActiveDragType(data?.type as 'holding' | 'sequence' | null);
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) { setDropTarget(null); return; }
    const activeData = active.data.current as { type: string; date?: string } | undefined;
    const overData = over.data.current as { type: string; date?: string } | undefined;
    let targetDate: string | undefined;
    if (overData?.date) targetDate = overData.date;
    else if (typeof over.id === 'string' && over.id.startsWith('seq-')) targetDate = over.id.slice(4);
    if (!targetDate) { setDropTarget(null); return; }
    if (activeData?.type === 'sequence' && activeData.date === targetDate) { setDropTarget(null); return; }
    setDropTarget({ date: targetDate, overId: over.id as string });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const activeData = active.data.current as { type: string; date?: string } | undefined;
    setActiveDragTask(null);
    setActiveDragType(null);
    setDropTarget(null);
    if (!over) return;
    const overData = over.data.current as { type: string; date?: string } | undefined;
    let targetDate: string | undefined;
    if (overData?.date) targetDate = overData.date;
    else if (typeof over.id === 'string' && over.id.startsWith('seq-')) targetDate = over.id.slice(4);

    if (activeData?.type === 'holding') {
      if (!targetDate) return;
      const targetSeq = store.getSequence(targetDate);
      const overIdx = targetSeq.findIndex(t => t.id === over.id);
      store.addToSequence(targetDate, active.id as string, overIdx >= 0 ? overIdx : undefined);
    } else if (activeData?.type === 'sequence') {
      const sourceDate = activeData.date!;
      if (!targetDate) return;
      if (sourceDate === targetDate) {
        if (active.id === over.id) return;
        const sequence = store.getSequence(sourceDate);
        const oldIndex = sequence.findIndex(t => t.id === active.id);
        const newIndex = sequence.findIndex(t => t.id === over.id);
        if (oldIndex !== -1 && newIndex !== -1) {
          store.reorderSequence(sourceDate, arrayMove(sequence, oldIndex, newIndex).map(t => t.id));
        }
      } else {
        const targetSeq = store.getSequence(targetDate);
        const overIdx = targetSeq.findIndex(t => t.id === over.id);
        store.removeFromSequence(sourceDate, active.id as string);
        store.addToSequence(targetDate, active.id as string, overIdx >= 0 ? overIdx : undefined);
      }
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
    >
      <div className="app-shell">
        <div className="top-bar">
          <span className="app-title">Sequencer</span>
          <div style={{ display: 'flex', gap: '6px' }}>
            {!routineMode && (
              <>
                <button className="top-bar-btn" onClick={() => setHideWeekends(v => !v)}>
                  {hideWeekends ? 'Show weekends' : 'Hide weekends'}
                </button>
                <button className="top-bar-btn" onClick={() => setHideCompleted(v => !v)}>
                  {hideCompleted ? 'Show done' : 'Hide done'}
                </button>
              </>
            )}
            <button className="top-bar-btn" onClick={() => setView('focus')}>Day</button>
          </div>
        </div>

        {/* Holding panel — tasks or routine controls */}
        {routineMode ? (
          <div className="holding-panel">
            <RoutineControls today={today} store={routineStore} />
          </div>
        ) : (
          <div className="holding-panel">
            <div className="section-label">
              Tasks
              <button className="add-btn" onClick={() => { setAddModalDate(today); setShowAddModal(true); }}>+ New</button>
            </div>
            {holdingTasks.length === 0 && <div className="empty-hint">No unassigned tasks</div>}
            {holdingTasks.map(task => (
              <HoldingTaskRow
                key={task.id}
                task={task}
                today={today}
                onToggle={() => store.toggleComplete(task.id)}
                onDelete={() => store.deleteTask(task.id)}
                onSendToday={() => store.addToSequence(today, task.id)}
                onAssignDay={(date) => store.addToSequence(date, task.id)}
                onUpdateNotes={notes => store.updateTask(task.id, { notes })}
              />
            ))}
          </div>
        )}

        {/* Scroll area — task timeline or routine timeline */}
        <div className="scroll-container">
          {routineMode ? (
            <RoutineTimeline dates={dates} today={today} todayRef={todayRef} store={routineStore} />
          ) : (
            dates.map(date => (
              <DaySection
                key={date}
                date={date}
                isToday={date === today}
                todayRef={todayRef}
                store={store}
                hideCompleted={hideCompleted}
                isDragging={activeDragTask !== null}
                dropOverId={dropTarget?.date === date ? dropTarget.overId : undefined}
              />
            ))
          )}
        </div>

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
            onClick={() => { setRoutineMode(v => !v); setActivePanel(null); }}
          >Routine</button>
        </div>

        {activePanel === 'notes' && (
          <div className="panel-wrap">
            <textarea
              className="day-notes-area"
              value={store.getDayNotes(today)}
              placeholder="Day notes..."
              onChange={e => store.setDayNotes(today, e.target.value)}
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

        {showAddModal && addModalDate !== null && (
          <AddTaskModal
            targetDate={addModalDate}
            onClose={() => { setShowAddModal(false); setAddModalDate(null); }}
            onAdd={(title, notes, lockedDate, lockedAt) => {
              const task = store.addTask(title, notes, lockedDate, lockedAt);
              if (lockedDate === addModalDate) {
                store.addToSequence(addModalDate, task.id);
              }
              setShowAddModal(false);
              setAddModalDate(null);
            }}
          />
        )}
      </div>

      <DragOverlay>
        {activeDragTask && (
          <div className={`drag-overlay-row ${activeDragType === 'holding' ? 'drag-overlay-holding' : ''}`}>
            <span className="drag-overlay-handle">⠿</span>
            <span className="drag-overlay-title">{activeDragTask.title}</span>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
