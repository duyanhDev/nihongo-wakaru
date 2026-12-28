'use client';
import { useState } from 'react';
import { DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GraduationCap, GripVertical, Library, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Pager } from '@/components/pager';
import { ReviewFlow } from '@/components/review-flow';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { timeAgo, useCatalog, type CatalogEntry } from '@/lib/catalog';

const BASE = '/api/vocab/sentences';
const MAX_REVIEW = 20; // each ticked sentence is one request when the quiz is built
const rowBtn = 'outline-none focus-visible:ring-3 focus-visible:ring-ring/50';

interface Props {
  catalog: ReturnType<typeof useCatalog>;
  onSelect: (e: CatalogEntry) => void;
}

/** The user's own sentences, in the order they gave it (new sentences first), a page at a time. Opening one shows its word-by-word breakdown. */
export function CatalogView({ catalog, onSelect }: Props) {
  const { entries, loading, error: loadError, page, pageCount, changing, setPage } = catalog;
  const [local, setLocal] = useState<CatalogEntry[] | null>(null); // the dragged order, shown until the server's list is back
  const [pendingDelete, setPendingDelete] = useState<CatalogEntry | null>(null);
  const [text, setText] = useState('');
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState<Map<number, CatalogEntry>>(new Map()); // ticked sentences, kept across pages
  const [reviewing, setReviewing] = useState<CatalogEntry[] | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const list = local ?? entries;

  function tick(r: CatalogEntry) {
    if (!picked.has(r.id) && picked.size >= MAX_REVIEW) return void toast.error(`Chọn tối đa ${MAX_REVIEW} câu cho một bài ôn tập.`);
    setPicked((p) => {
      const n = new Map(p);
      if (!n.delete(r.id)) n.set(r.id, r);
      return n;
    });
  }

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
    }, 'Đã thêm bài học.');
    setAdding(false);
  }

  const addForm = (
    <form onSubmit={add} className="flex gap-2 rounded-2xl border bg-card p-2 shadow-sm">
      <Input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Thêm bài học mới: romaji, kana hoặc kanji"
        aria-label="Câu tiếng Nhật cần thêm"
        className="h-11 rounded-xl border-0 bg-transparent px-3 shadow-none focus-visible:ring-0"
      />
      <Button type="submit" disabled={adding} className="h-11 rounded-xl px-4">
        <Plus /> {adding ? 'Đang phân tích…' : 'Thêm'}
      </Button>
    </form>
  );
  if (reviewing) return <ReviewFlow entries={reviewing} onClose={() => setReviewing(null)} />;
  if (loading) return <p className="text-muted-foreground">Đang tải…</p>;
  if (loadError) return <p role="alert" className="text-destructive">Không tải được danh mục: {loadError.message}</p>;

  return (
    <div className="space-y-4">
      {addForm}
      {picked.size > 0 && (
        <div className="sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-2xl border bg-card p-3 shadow-md">
          <span className="flex-1 text-sm font-medium">Đã chọn {picked.size} câu</span>
          <Button variant="outline" onClick={() => setPicked(new Map())}>Bỏ chọn</Button>
          <Button onClick={() => setReviewing([...picked.values()])}><GraduationCap /> Tạo bài ôn tập</Button>
        </div>
      )}
      {list.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed p-12 text-center">
          <Library className="size-8 text-muted-foreground" aria-hidden />
          <p className="font-medium">Chưa có bài học nào</p>
          <p className="text-sm text-muted-foreground">Nhập một câu ở ô phía trên để tạo bài học đầu tiên.</p>
        </div>
      ) : (
        <DndContext id="catalog" sensors={sensors} collisionDetection={closestCenter} onDragEnd={dragEnd}>
          <SortableContext items={list.map((r) => r.id)} strategy={verticalListSortingStrategy}>
            <ul className="space-y-3">
              {list.map((r) => (
                <SortableRow
                  key={r.id}
                  entry={r}
                  ticked={picked.has(r.id)}
                  onTick={() => tick(r)}
                  onSelect={onSelect}
                  onTranslation={(t) => act(() => api('PATCH', `${BASE}/${r.id}`, { translation: t }), 'Đã lưu bản dịch.')}
                  onDelete={() => setPendingDelete(r)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(o) => !o && setPendingDelete(null)}
        title="Xoá bài học?"
        description={pendingDelete ? `“${pendingDelete.sentence}” sẽ bị xoá khỏi danh mục của bạn. Các từ của câu vẫn được giữ.` : ''}
        confirmLabel="Xoá"
        onConfirm={() =>
          pendingDelete &&
          act(async () => {
            await api('DELETE', `${BASE}/${pendingDelete.id}`);
            setPicked((p) => (p.delete(pendingDelete.id), new Map(p)));
          }, 'Đã xoá bài học.')
        }
      />
      <Pager page={page} count={pageCount} onPage={setPage} disabled={changing} />
    </div>
  );
}

function RowText({ r }: { r: CatalogEntry }) {
  return (
    <>
      <span className="mb-1 inline-block rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">Bài {r.id}</span>
      <span lang="ja" className="font-jp block text-xl font-bold">{r.sentence}</span>
      {r.translation && <span className="mt-1 block">{r.translation}</span>}
      <span className="mt-1 block text-xs text-muted-foreground">{timeAgo(new Date(r.createdAt).getTime())}</span>
    </>
  );
}

function SortableRow({ entry: r, ticked, onTick, onSelect, onTranslation, onDelete }: { entry: CatalogEntry; ticked: boolean; onTick: () => void; onSelect: (e: CatalogEntry) => void; onTranslation: (t: string) => void; onDelete: () => void }) {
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
      className={`flex items-stretch gap-1 rounded-2xl border bg-card shadow-sm transition-colors hover:border-primary/40 ${editing ? '' : isDragging ? 'relative z-10 cursor-grabbing shadow-lg' : 'cursor-grab'}`}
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
      <label className="flex cursor-pointer items-center px-1">
        <input type="checkbox" checked={ticked} onChange={onTick} aria-label={`Chọn câu "${r.sentence}" để ôn tập`} className="size-4 accent-primary" />
      </label>
      <div className="min-w-0 flex-1 py-3">
        {editing ? (
          <>
            <span className="mb-1 inline-block rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">Bài {r.id}</span>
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
