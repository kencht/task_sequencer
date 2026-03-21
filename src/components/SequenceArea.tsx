import React from 'react';
import { useDroppable } from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Task } from '../types';
import { TaskRow } from './TaskRow';
import type { useStore } from '../useStore';
import './SequenceArea.css';

type Store = ReturnType<typeof useStore>;

function SortableTaskRow({ task, store, date }: { task: Task; store: Store; date: string }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: 'sequence', date },
  });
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
  isDragging?: boolean;
  dropOverId?: string;
}

export function SequenceArea({ date, sequence, store, isDragging, dropOverId }: Props) {
  const { setNodeRef } = useDroppable({ id: `seq-${date}` });
  const ids = sequence.map(t => t.id);

  const overIdx = dropOverId ? sequence.findIndex(t => t.id === dropOverId) : -1;
  const insertIndex = overIdx >= 0 ? overIdx : sequence.length;
  const showGap = dropOverId !== undefined;

  return (
    <div
      className={`sequence-area${isDragging ? ' drag-active' : ''}`}
      ref={setNodeRef}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {sequence.map((task, i) => (
          <React.Fragment key={task.id}>
            {showGap && insertIndex === i && <div className="drop-gap" />}
            <SortableTaskRow task={task} store={store} date={date} />
          </React.Fragment>
        ))}
        {showGap && insertIndex === sequence.length && <div className="drop-gap" />}
      </SortableContext>
    </div>
  );
}
