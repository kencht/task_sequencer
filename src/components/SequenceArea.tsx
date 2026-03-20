import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Task } from '../types';
import { TaskRow } from './TaskRow';
import type { useStore } from '../useStore';
import './SequenceArea.css';

type Store = ReturnType<typeof useStore>;

function SortableTaskRow({ task, store, date }: { task: Task; store: Store; date: string }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };
  return (
    <div ref={setNodeRef} style={style}>
      <TaskRow
        task={task}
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

interface Props {
  date: string;
  sequence: Task[];
  store: Store;
}

export function SequenceArea({ date, sequence, store }: Props) {
  const sensors = useSensors(useSensor(PointerSensor));

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = sequence.findIndex(t => t.id === active.id);
    const newIndex = sequence.findIndex(t => t.id === over.id);
    const newOrder = arrayMove(sequence, oldIndex, newIndex).map(t => t.id);
    store.reorderSequence(date, newOrder);
  }

  const ids = sequence.map(t => t.id);

  return (
    <div className="sequence-area">
      {sequence.length === 0 && (
        <div className="sequence-empty">Drag tasks here or use → to add them to your sequence</div>
      )}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {sequence.map(task => (
            <SortableTaskRow key={task.id} task={task} store={store} date={date} />
          ))}
        </SortableContext>
      </DndContext>
    </div>
  );
}
