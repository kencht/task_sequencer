import type { useStore } from '../useStore';
import { TaskRow } from './TaskRow';
import { SequenceArea } from './SequenceArea';
import './DaySection.css';

interface Props {
  date: string;
  isToday: boolean;
  todayRef?: React.RefObject<HTMLDivElement | null>;
  store: ReturnType<typeof useStore>;
  hideCompleted: boolean;
  isDragging?: boolean;
  dropOverId?: string;
}

function formatDayName(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-GB', { weekday: 'long' });
}

function formatDayDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
}

export function DaySection({ date, isToday, todayRef, store, hideCompleted, isDragging, dropOverId }: Props) {
  const incomplete = isToday ? store.getIncomplete(date) : [];
  const sequence = store.getSequence(date);
  const displaySequence = hideCompleted ? sequence.filter(t => !t.completed) : sequence;

  return (
    <div className="day-section" ref={isToday ? todayRef : undefined}>
      <div className="day-divider">
        <span className="day-name">{formatDayName(date)}</span>
        <span className="day-date">{formatDayDate(date)}</span>
        {isToday && <span className="today-badge">Today</span>}
      </div>

      {isToday && incomplete.length > 0 && (
        <section className="section yesterday-section">
          <div className="section-label">Incomplete</div>
          {incomplete.map(task => (
            <TaskRow
              key={task.id}
              task={task}
              onToggle={() => store.toggleComplete(task.id)}
              onAddToSequence={task.lockedDate ? undefined : () => store.moveToSequence(date, task.id)}
              showAdd
              dim
            />
          ))}
        </section>
      )}

      <section className="section sequence-section">
        <SequenceArea date={date} sequence={displaySequence} store={store} isDragging={isDragging} dropOverId={dropOverId} />
      </section>
    </div>
  );
}
