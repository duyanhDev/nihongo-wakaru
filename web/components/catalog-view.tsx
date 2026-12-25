'use client';
import { useState } from 'react';
import { DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Library, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { timeAgo, useCatalog, type CatalogEntry } from '@/lib/catalog';

const BASE = '/api/vocab/sentences';
const rowBtn = 'outline-none focus-visible:ring-3 focus-visible:ring-ring/50';

interface Props {
  catalog: ReturnType<typeof useCatalog>;
  onSelect: (e: CatalogEntry) => void;
  /** Editors and admins can add, edit, delete and drag. The server checks the role again on every call. */
  canEdit: boolean;
}

/** Every sentence anyone analysed, in the order the editors gave it (new sentences first). Opening one shows its word-by-word breakdown. */
export function CatalogView({ catalog, onSelect, canEdit }: Props) {
  const { entries, loading, error: loadError, hasMore, loadingMore, loadMore } = catalog;
  const [local, setLocal] = useState<CatalogEntry[] | null>(null); // the dragged order, shown until the server's list is back
  const [pendingDelete, setPendingDelete] = useState<CatalogEntry | null>(null);
  const [text, setText] = useState('');
  const [adding, setAdding] = useState(false);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const list = local ?? entries;

  // Run a change, then re-read the list. On failure the list goes back to what the server has.
  async function act(fn: () => Promise<unknown>, done?: string) {
    try {
      await fn();
      await catalog.refresh();
      if (done) toast.success(done);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLocal(null);
    }
  }

  function dragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const to = list.findIndex((r) => r.id === over.id);
    const next = arrayMove(list, list.findIndex((r) => r.id === active.id), to);
    setLocal(next);
    void act(() => api('PATCH', `${BASE}/${active.id}/move`, { afterId: to === 0 ? null : next[to - 1].id }));
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setAdding(true);
    await act(async () => {
      await api('POST', BASE, { text: text.trim() });
      setText('');
    }, 'Đã thêm câu vào danh mục.');
    setAdding(false);
  }

  const addForm = canEdit && (
    <form onSubmit={add} className="flex gap-2">
      <Input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Thêm câu vào danh mục: romaji, kana hoặc kanji"
        aria-label="Câu tiếng Nhật cần thêm"
        className="h-11 rounded-xl bg-card px-4"
      />
      <Button type="submit" disabled={adding} className="h-11 rounded-xl px-4">
        <Plus /> {adding ? 'Đang phân tích…' : 'Thêm'}
      </Button>
    </form>
  );
  if (loading) return <p className="text-muted-foreground">Đang tải…</p>;
  if (loadError) return <p role="alert" className="text-destructive">Không tải được danh mục: {loadError.message}</p>;

  return (
    <div className="space-y-4">
      {addForm}
      {list.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed p-12 text-center">
          <Library className="size-8 text-muted-foreground" aria-hidden />
          <p className="font-medium">Chưa có câu nào được phân tích</p>
          <p className="text-sm text-muted-foreground">Các câu mọi người phân tích sẽ hiện ở đây.</p>
        </div>
      ) : canEdit ? (
        <DndContext id="catalog" sensors={sensors} collisionDetection={closestCenter} onDragEnd={dragEnd}>
          <SortableContext items={list.map((r) => r.id)} strategy={verticalListSortingStrategy}>
            <ul className="space-y-3">
              {list.map((r) => (
                <SortableRow
                  key={r.id}
                  entry={r}
                  onSelect={onSelect}
                  onTranslation={(t) => act(() => api('PATCH', `${BASE}/${r.id}`, { translation: t }), 'Đã lưu bản dịch.')}
                  onDelete={() => setPendingDelete(r)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      ) : (
        <ul className="space-y-3">
          {list.map((r) => (
            <li key={r.id}>
              <button onClick={() => onSelect(r)} className={`block w-full rounded-2xl border bg-card p-4 text-left hover:bg-muted/50 ${rowBtn}`}>
                <RowText r={r} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(o) => !o && setPendingDelete(null)}
        title="Xoá câu khỏi danh mục?"
        description={pendingDelete ? `“${pendingDelete.sentence}” sẽ bị xoá khỏi danh mục của mọi người. Các từ của câu vẫn được giữ.` : ''}
        confirmLabel="Xoá"
        onConfirm={() => pendingDelete && act(() => api('DELETE', `${BASE}/${pendingDelete.id}`), 'Đã xoá câu.')}
      />
      {hasMore && (
        <Button variant="outline" onClick={loadMore} disabled={loadingMore}>
          {loadingMore ? 'Đang tải…' : 'Tải thêm'}
        </Button>
      )}
    </div>
  );
}

function RowText({ r }: { r: CatalogEntry }) {
  return (
    <>
      <span className="text-xs font-semibold text-muted-foreground">#{r.id}</span>
      <span lang="ja" className="font-jp block text-xl font-bold">{r.sentence}</span>
      {r.translation && <span className="mt-1 block">{r.translation}</span>}
      <span className="mt-1 block text-xs text-muted-foreground">{timeAgo(new Date(r.createdAt).getTime())}</span>
    </>
  );
}

function SortableRow({ entry: r, onSelect, onTranslation, onDelete }: { entry: CatalogEntry; onSelect: (e: CatalogEntry) => void; onTranslation: (t: string) => void; onDelete: () => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: r.id });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(r.translation);
  const done = (save: boolean) => {
    setEditing(false);
    if (save && draft.trim() && draft.trim() !== r.translation) onTranslation(draft.trim());
  };
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      // Drag from anywhere on the card; not while editing, so the text field can still select text.
      {...(editing ? {} : listeners)}
      className={`flex items-stretch gap-1 rounded-2xl border bg-card ${editing ? '' : isDragging ? 'relative z-10 cursor-grabbing shadow-lg' : 'cursor-grab'}`}
    >
      {/* Keyboard users focus this and press Space/Enter, then the arrow keys. */}
      <button
        {...attributes}
        ref={setActivatorNodeRef}
        aria-label={`Đổi vị trí câu "${r.sentence}" bằng bàn phím`}
        className={`rounded-l-2xl px-2 text-muted-foreground hover:text-foreground ${rowBtn}`}
      >
        <GripVertical className="size-5" />
      </button>
      <div className="min-w-0 flex-1 py-3">
        {editing ? (
          <>
            <span className="text-xs font-semibold text-muted-foreground">#{r.id}</span>
            <span lang="ja" className="font-jp block text-xl font-bold">{r.sentence}</span>
            <input
              autoFocus
              aria-label="Nghĩa của câu"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => done(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') done(true);
                if (e.key === 'Escape') done(false);
              }}
              className="mt-1 h-10 w-full rounded-lg border bg-background px-2.5 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </>
        ) : (
          <button onClick={() => onSelect(r)} className={`block w-full rounded-lg text-left ${rowBtn}`}>
            <RowText r={r} />
          </button>
        )}
      </div>
      <div className="flex flex-col justify-center gap-1 pr-2">
        <button
          aria-label={`Sửa nghĩa của câu "${r.sentence}"`}
          onClick={() => {
            setDraft(r.translation);
            setEditing(true);
          }}
          className={`rounded-lg p-2 text-muted-foreground hover:text-foreground ${rowBtn}`}
        >
          <Pencil className="size-4" />
        </button>
        <button aria-label={`Xoá câu "${r.sentence}"`} onClick={onDelete} className={`rounded-lg p-2 text-muted-foreground hover:text-destructive ${rowBtn}`}>
          <Trash2 className="size-4" />
        </button>
      </div>
    </li>
  );
}
