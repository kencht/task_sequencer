import { useState, useRef, useEffect } from 'react';
import './AddTaskModal.css';

interface Props {
  today: string;
  onClose: () => void;
  onAdd: (title: string, notes?: string, lockedDate?: string, lockedAt?: string) => void;
}

export function AddTaskModal({ today, onClose, onAdd }: Props) {
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [lockDate, setLockDate] = useState('');
  const [lockTime, setLockTime] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    if (lockDate && !lockTime) return; // time required when date is set
    const lockedDate = lockDate || undefined;
    const lockedAt = lockDate && lockTime ? `${lockDate}T${lockTime}:00` : undefined;
    onAdd(title.trim(), notes.trim() || undefined, lockedDate, lockedAt);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') onClose();
  }

  return (
    <div className="modal-overlay" onClick={onClose} onKeyDown={handleKeyDown}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span>New Task</span>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="field">
            <input
              ref={inputRef}
              className="title-input"
              placeholder="Task title"
              value={title}
              maxLength={40}
              onChange={e => setTitle(e.target.value)}
            />
            <span className="char-count">{title.length}/40</span>
          </div>
          <textarea
            className="notes-input"
            placeholder="Notes (optional)"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            rows={2}
          />
          <div className="lock-row">
            <label className="lock-label">Lock to</label>
            <input
              type="date"
              className="date-input"
              value={lockDate}
              min={today}
              onChange={e => { setLockDate(e.target.value); setLockTime(''); }}
            />
            <input
              type="time"
              className="time-input"
              value={lockTime}
              disabled={!lockDate}
              required={!!lockDate}
              onChange={e => setLockTime(e.target.value)}
            />
            <button
              type="button"
              className="now-btn"
              onClick={() => {
                const now = new Date();
                setLockDate(now.toISOString().slice(0, 10));
                setLockTime(now.toTimeString().slice(0, 5));
              }}
            >Now</button>
          </div>
          {lockDate && !lockTime && (
            <div className="lock-hint">Time required when locking to a date</div>
          )}
          <button className="submit-btn" type="submit" disabled={!title.trim() || (!!lockDate && !lockTime)}>
            Add Task
          </button>
        </form>
      </div>
    </div>
  );
}
