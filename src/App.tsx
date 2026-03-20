import { useState } from 'react';
import { useStore } from './useStore';
import { TaskRow } from './components/TaskRow';
import { AddTaskModal } from './components/AddTaskModal';
import { SequenceArea } from './components/SequenceArea';
import { Pinboard } from './components/Pinboard';
import './App.css';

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

export default function App() {
  const store = useStore();
  const [viewDate, setViewDate] = useState(store.today);
  const [showAddModal, setShowAddModal] = useState(false);
  const [hideCompleted, setHideCompleted] = useState(false);
  const [activePanel, setActivePanel] = useState<'notes' | 'pinboard' | null>(null);
  const holdingTasks = store.getHoldingTasks(viewDate);
  const incomplete = store.getIncomplete(viewDate);
  const sequence = store.getSequence(viewDate);

  return (
    <div className="app-shell">
      <div className="app">
        <header className="app-header">
          <button className="nav-btn" onClick={() => setViewDate(d => offsetDate(d, -1))}>‹</button>
          <h1 className="date-title">{formatDisplayDate(viewDate)}</h1>
          {viewDate !== store.today && (
            <button className="today-btn" onClick={() => setViewDate(store.today)}>Today</button>
          )}
          <button className="nav-btn" onClick={() => setViewDate(d => offsetDate(d, 1))}>›</button>
        </header>

        {/* Incomplete from past days */}
        {incomplete.length > 0 && (
          <section className="section yesterday-section">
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

        {/* Holding / new tasks */}
        <section className="section holding-section">
          <div className="section-label">
            Tasks
            <button className="add-btn" onClick={() => setShowAddModal(true)}>+ New</button>
          </div>
          {holdingTasks.length === 0 && (
            <div className="empty-hint">No tasks — add one above</div>
          )}
          {holdingTasks.map(task => (
            <TaskRow
              key={task.id}
              task={task}
              onToggle={() => store.toggleComplete(task.id)}
              onAddToSequence={() => store.addToSequence(viewDate, task.id)}
              onDelete={() => store.deleteTask(task.id)}
              showAdd
            />
          ))}
        </section>

        {/* Sequence */}
        <section className="section sequence-section">
          <div className="section-label">Sequence</div>
          <SequenceArea
            date={viewDate}
            sequence={hideCompleted ? sequence.filter(t => !t.completed) : sequence}
            store={store}
          />
          {sequence.some(t => t.completed) && (
            <button className="hide-completed-btn" onClick={() => setHideCompleted(v => !v)}>
              {hideCompleted ? 'Show completed' : 'Hide completed'}
            </button>
          )}
        </section>

        <div className="bottom-bar">
          <button
            className={`bottom-btn ${activePanel === 'notes' ? 'active' : ''}`}
            onClick={() => setActivePanel(p => p === 'notes' ? null : 'notes')}
          >Notes</button>
          <button
            className={`bottom-btn ${activePanel === 'pinboard' ? 'active' : ''}`}
            onClick={() => setActivePanel(p => p === 'pinboard' ? null : 'pinboard')}
          >Pinboard</button>
        </div>
        {activePanel === 'notes' && (
          <textarea
            className="day-notes-area"
            value={store.getDayNotes(viewDate)}
            placeholder="Day notes..."
            onChange={e => store.setDayNotes(viewDate, e.target.value)}
            rows={5}
          />
        )}
        {activePanel === 'pinboard' && (
          <Pinboard
            items={store.getPinboard()}
            onReorder={store.reorderPinboard}
            onDelete={store.deletePinboardItem}
            onAdd={store.addPinboardItem}
            onUpdate={store.updatePinboardItem}
          />
        )}

        {showAddModal && (
          <AddTaskModal
            today={viewDate}
            onClose={() => setShowAddModal(false)}
            onAdd={(title, notes, lockedDate, lockedAt) => {
              const task = store.addTask(title, notes, lockedDate, lockedAt);
              if (lockedDate === viewDate) {
                store.addToSequence(viewDate, task.id);
              }
              setShowAddModal(false);
            }}
          />
        )}
      </div>
    </div>
  );
}
