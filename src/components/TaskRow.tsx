import { useState, useRef } from 'react';
import type { Task } from '../types';
import './TaskRow.css';

interface Props {
  task: Task;
  onToggle: () => void;
  onAddToSequence?: () => void;
  showAdd?: boolean;
  dim?: boolean;
  dragHandle?: React.ReactNode;
  onRemove?: () => void;
  onDelete?: () => void;
  onUpdateNotes?: (notes: string) => void;
  onUpdateLock?: (lockedDate: string, lockedAt: string) => void;
  wrapClassName?: string;
}

export function TaskRow({ task, onToggle, onAddToSequence, showAdd, dim, dragHandle, onRemove, onDelete, onUpdateNotes, onUpdateLock, wrapClassName }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState(task.notes ?? '');
  const [lockOpen, setLockOpen] = useState(false);
  const [lockDate, setLockDate] = useState('');
  const [lockTime, setLockTime] = useState('');
  const hasNotes = !!task.notes?.trim();
  const canExpand = !!onUpdateNotes || hasNotes;
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function handleRowClick() {
    if (!canExpand) return;
    setExpanded(e => !e);
    if (!expanded) setDraft(task.notes ?? '');
  }

  function handleBlur() {
    if (onUpdateNotes) onUpdateNotes(draft);
  }

  function openLock(e: React.MouseEvent) {
    e.stopPropagation();
    const existing = task.lockedAt ? new Date(task.lockedAt) : new Date();
    setLockDate(existing.toISOString().slice(0, 10));
    setLockTime(existing.toTimeString().slice(0, 5));
    setLockOpen(v => !v);
  }

  function setNow(e: React.MouseEvent) {
    e.stopPropagation();
    const now = new Date();
    setLockDate(now.toISOString().slice(0, 10));
    setLockTime(now.toTimeString().slice(0, 5));
  }

  function saveLock(e: React.MouseEvent) {
    e.stopPropagation();
    if (onUpdateLock && lockDate && lockTime) {
      onUpdateLock(lockDate, `${lockDate}T${lockTime}:00`);
      setLockOpen(false);
    }
  }

  function clearLock(e: React.MouseEvent) {
    e.stopPropagation();
    if (onUpdateLock) {
      onUpdateLock('', '');
      setLockOpen(false);
    }
  }

  return (
    <div className={`task-row-wrap ${task.completed ? 'completed' : ''} ${dim ? 'dim' : ''} ${wrapClassName ?? ''}`}>
      <div
        className="task-row"
        onClick={handleRowClick}
        style={canExpand ? { cursor: 'pointer' } : undefined}
      >
        {dragHandle && <span className="drag-handle" onClick={e => e.stopPropagation()}>{dragHandle}</span>}
        <button className="tick-btn" onClick={e => { e.stopPropagation(); onToggle(); }} aria-label="toggle complete">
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
        {canExpand && (
          <span className="notes-indicator">{expanded ? '▲' : '▼'}</span>
        )}
        {onUpdateLock && (
          <button
            className={`row-action-btn clock-btn ${lockOpen ? 'active' : ''}`}
            onClick={openLock}
            title="Set lock time"
          >⏱</button>
        )}
        {showAdd && onAddToSequence && !task.completed && (
          <button
            className="row-action-btn"
            onClick={e => { e.stopPropagation(); onAddToSequence(); }}
            title="Add to sequence"
          >→</button>
        )}
        {onRemove && (
          <button
            className="row-action-btn remove-btn"
            onClick={e => { e.stopPropagation(); onRemove(); }}
            title="Remove from sequence"
          >×</button>
        )}
        {onDelete && (
          <button
            className="row-action-btn remove-btn"
            onClick={e => { e.stopPropagation(); onDelete(); }}
            title="Delete task"
          >×</button>
        )}
      </div>
      {lockOpen && (
        <div className="lock-panel" onClick={e => e.stopPropagation()}>
          <input
            type="date"
            className="lock-panel-input"
            value={lockDate}
            onChange={e => setLockDate(e.target.value)}
          />
          <input
            type="time"
            className="lock-panel-input"
            value={lockTime}
            onChange={e => setLockTime(e.target.value)}
          />
          <button className="lock-panel-btn" onClick={setNow}>Now</button>
          <button className="lock-panel-btn lock-panel-save" onClick={saveLock} disabled={!lockDate || !lockTime}>Set</button>
          {task.lockedAt && <button className="lock-panel-btn lock-panel-clear" onClick={clearLock}>Clear</button>}
        </div>
      )}
      {expanded && (
        <div className="task-notes-wrap">
          {onUpdateNotes ? (
            <textarea
              ref={textareaRef}
              className="task-notes-edit"
              value={draft}
              placeholder="Add notes..."
              onChange={e => setDraft(e.target.value)}
              onBlur={handleBlur}
              onClick={e => e.stopPropagation()}
              autoFocus
              rows={3}
            />
          ) : (
            <div className="task-notes">{task.notes}</div>
          )}
        </div>
      )}
    </div>
  );
}
