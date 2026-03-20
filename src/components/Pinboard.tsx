import { useState } from 'react';
import {
  DndContext, closestCenter, PointerSensor, useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext, useSortable, verticalListSortingStrategy, arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { PinboardItem } from '../types';
import './Pinboard.css';

type Props = {
  items: PinboardItem[];
  onReorder: (items: PinboardItem[]) => void;
  onDelete: (id: string) => void;
  onAdd: (title: string) => void;
  onUpdate: (id: string, patch: Partial<Pick<PinboardItem, 'title' | 'notes'>>) => void;
};

function SortablePin({ item, onDelete, onUpdate }: {
  item: PinboardItem;
  onDelete: () => void;
  onUpdate: (patch: Partial<Pick<PinboardItem, 'title' | 'notes'>>) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(item.title);
  const [expanded, setExpanded] = useState(false);
  const [notesDraft, setNotesDraft] = useState(item.notes ?? '');

  function commitTitle() {
    const val = titleDraft.trim();
    if (val) onUpdate({ title: val });
    else setTitleDraft(item.title);
    setEditingTitle(false);
  }

  return (
    <div ref={setNodeRef} style={style} className="pin-wrap">
      <div className="pin-row">
        <span className="pin-drag" onClick={e => e.stopPropagation()} {...attributes} {...listeners}>⠿</span>
        {editingTitle ? (
          <input
            className="pin-title-input"
            value={titleDraft}
            maxLength={40}
            autoFocus
            onChange={e => setTitleDraft(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={e => { if (e.key === 'Enter') commitTitle(); if (e.key === 'Escape') { setTitleDraft(item.title); setEditingTitle(false); } }}
            onClick={e => e.stopPropagation()}
          />
        ) : (
          <span className="pin-title" onDoubleClick={e => { e.stopPropagation(); setTitleDraft(item.title); setEditingTitle(true); }}>
            {item.title}
          </span>
        )}
        <span
          className="pin-notes-indicator"
          onClick={e => { e.stopPropagation(); setExpanded(v => !v); if (!expanded) setNotesDraft(item.notes ?? ''); }}
        >{expanded ? '▲' : '▼'}</span>
        <button className="pin-delete" onClick={e => { e.stopPropagation(); onDelete(); }}>×</button>
      </div>
      {expanded && (
        <div className="pin-notes-wrap">
          <textarea
            className="pin-notes-edit"
            value={notesDraft}
            placeholder="Add notes..."
            rows={3}
            autoFocus
            onChange={e => setNotesDraft(e.target.value)}
            onBlur={() => onUpdate({ notes: notesDraft })}
            onClick={e => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}

export function Pinboard({ items, onReorder, onDelete, onAdd, onUpdate }: Props) {
  const [draft, setDraft] = useState('');
  const sensors = useSensors(useSensor(PointerSensor));

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = items.findIndex(i => i.id === active.id);
    const newIndex = items.findIndex(i => i.id === over.id);
    onReorder(arrayMove(items, oldIndex, newIndex));
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && draft.trim()) {
      onAdd(draft.trim());
      setDraft('');
    }
  }

  return (
    <div className="pinboard">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={items.map(i => i.id)} strategy={verticalListSortingStrategy}>
          {items.map(item => (
            <SortablePin
              key={item.id}
              item={item}
              onDelete={() => onDelete(item.id)}
              onUpdate={patch => onUpdate(item.id, patch)}
            />
          ))}
        </SortableContext>
      </DndContext>
      <input
        className="pin-add-input"
        placeholder="Add item... (Enter)"
        value={draft}
        maxLength={40}
        onChange={e => setDraft(e.target.value)}
        onKeyDown={handleKeyDown}
      />
    </div>
  );
}
