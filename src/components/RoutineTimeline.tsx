import type { RoutineStore } from '../useRoutineStore';
import { RoutineRow } from './RoutinePanel';
import './DaySection.css';

function formatDayName(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'long' });
}

function formatDayDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
}

interface RoutineDaySectionProps {
  date: string;
  today: string;
  isToday: boolean;
  todayRef?: React.RefObject<HTMLDivElement | null>;
  store: RoutineStore;
}

function RoutineDaySection({ date, today, isToday, todayRef, store }: RoutineDaySectionProps) {
  const items = store.state.items.filter(i => store.isActiveFor(i, date));

  return (
    <div className="day-section" ref={isToday ? todayRef : undefined}>
      <div className="day-divider">
        <span className="day-name">{formatDayName(date)}</span>
        <span className="day-date">{formatDayDate(date)}</span>
        {isToday && <span className="today-badge">Today</span>}
      </div>
      <section className="section">
        {items.map(item => (
          <RoutineRow
            key={item.id}
            item={item}
            date={date}
            today={today}
            store={store}
            completable
            onSkip={() => store.skipOccurrence(item.id, date)}
          />
        ))}
        {items.length === 0 && (
          <div style={{ height: '8px' }} />
        )}
      </section>
    </div>
  );
}

interface Props {
  dates: string[];
  today: string;
  todayRef: React.RefObject<HTMLDivElement | null>;
  store: RoutineStore;
}

export function RoutineTimeline({ dates, today, todayRef, store }: Props) {
  return (
    <>
      {dates.map(date => (
        <RoutineDaySection
          key={date}
          date={date}
          today={today}
          isToday={date === today}
          todayRef={todayRef}
          store={store}
        />
      ))}
    </>
  );
}
