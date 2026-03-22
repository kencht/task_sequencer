import { useSortable, SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Task, RoutineItem } from '../types';
import type { useStore } from '../useStore';
import type { RoutineStore } from '../useRoutineStore';
import { TaskRow } from './TaskRow';
import { RoutineRow } from './RoutinePanel';

type Store = ReturnType<typeof useStore>;

function SortableTaskRow({
  task, store, date,
}: { task: Task; store: Store; date: string }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  return (
    <div ref={setNodeRef} style={style}>
      <TaskRow
        task={task}
        wrapClassName="combined-task"
        onToggle={() => store.toggleComplete(task.id)}
        onRemove={() => store.removeFromSequence(date, task.id)}
        onUpdateNotes={notes => store.updateTask(task.id, { notes })}
        onUpdateLock={(lockedDate, lockedAt) => store.updateTask(task.id, {
          lockedDate: lockedDate || undefined,
          lockedAt: lockedAt || undefined,
        })}
        dragHandle={<span {...attributes} {...listeners}>⠿</span>}
      />
    </div>
  );
}

function SortableRoutineItem({
  item, date, today, routineStore,
}: { item: RoutineItem; date: string; today: string; routineStore: RoutineStore }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  return (
    <div ref={setNodeRef} style={style}>
      <RoutineRow
        item={item}
        date={date}
        today={today}
        store={routineStore}
        wrapClassName="combined-routine"
        completable
        dragHandle={<span {...attributes} {...listeners}>⠿</span>}
        onSkip={() => routineStore.skipOccurrence(item.id, date)}
      />
    </div>
  );
}

interface Props {
  date: string;
  today: string;
  combinedIds: string[];
  store: Store;
  routineStore: RoutineStore;
}

export function CombinedSequenceArea({ date, today, combinedIds, store, routineStore }: Props) {
  return (
    <SortableContext items={combinedIds} strategy={verticalListSortingStrategy}>
      {combinedIds.map(id => {
        const task = store.state.tasks.find(t => t.id === id);
        if (task) {
          return <SortableTaskRow key={id} task={task} store={store} date={date} />;
        }
        const routine = routineStore.state.items.find(i => i.id === id);
        if (routine) {
          return <SortableRoutineItem key={id} item={routine} date={date} today={today} routineStore={routineStore} />;
        }
        return null;
      })}
    </SortableContext>
  );
}
