import { useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import type { Task } from '../types';
import './HoldingTaskRow.css';

interface Props {
  task: Task;
  today: string;
  onToggle: () => void;
  onDelete: () => void;
  onSendToday: () => void;
  onAssignDay: (date: string) => void;
  onUpdateNotes: (notes: string) => void;
}

export function HoldingTaskRow({ task, today, onToggle, onDelete, onSendToday, onAssignDay, onUpdateNotes }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [notesDraft, setNotesDraft] = useState(task.notes ?? '');
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignDate, setAssignDate] = useState('');

  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    data: { type: 'holding' },
  });

  const dragStyle = {
    transform: transform ? CSS.Translate.toString(transform) : undefined,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 999 : undefined,
  };

  return (
    <div className="holding-row-wrap" ref={setNodeRef} style={dragStyle}>
      <div className="holding-row">
        <span className="holding-drag-handle" {...attributes} {...listeners}>⠿</span>
        <button className="tick-btn" onClick={onToggle}>
          <span className={`tick ${task.completed ? 'ticked' : ''}`} />
        </button>
        <span className="task-title-group">
          <span className="task-title">{task.title}</span>
          {task.lockedAt && (
            <span className="lock-badge">
              {new Date(task.lockedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
        </span>
        {(!!task.notes?.trim()) && (
          <span className="notes-indicator" onClick={() => { setExpanded(v => !v); setNotesDraft(task.notes ?? ''); }}>
            {expanded ? '▲' : '▼'}
          </span>
        )}
        <button className="holding-btn today-assign-btn" onClick={onSendToday}>Today</button>
        <button className={`holding-btn assign-btn ${assignOpen ? 'active' : ''}`} onClick={() => setAssignOpen(v => !v)}>↗</button>
        <button className="row-action-btn remove-btn" onClick={onDelete}>×</button>
      </div>
      {assignOpen && (
        <div className="assign-panel">
          <input
            type="date"
            className="lock-panel-input"
            value={assignDate}
            min={today}
            onChange={e => setAssignDate(e.target.value)}
          />
          <button
            className="lock-panel-btn lock-panel-save"
            disabled={!assignDate}
            onClick={() => { if (assignDate) { onAssignDay(assignDate); setAssignOpen(false); setAssignDate(''); } }}
          >Go</button>
        </div>
      )}
      {expanded && (
        <div className="task-notes-wrap">
          <textarea
            className="task-notes-edit"
            value={notesDraft}
            placeholder="Add notes..."
            rows={3}
            autoFocus
            onChange={e => setNotesDraft(e.target.value)}
            onBlur={() => onUpdateNotes(notesDraft)}
          />
        </div>
      )}
    </div>
  );
}
