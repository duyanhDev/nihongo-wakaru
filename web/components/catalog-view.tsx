'use client';
import { useEffect, useRef, useState } from 'react';
import { DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Dialog } from '@base-ui/react/dialog';
import { Menu } from '@base-ui/react/menu';
import { ArrowUpToLine, Folder, GraduationCap, GripVertical, Library, MoreHorizontal, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Pager } from '@/components/pager';
import { Dropdown } from '@/components/ui/dropdown';
import { TopicSelect } from '@/components/topic-select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import type { CatalogEntry, useCatalog } from '@/lib/catalog';
import { useTopics } from '@/lib/topics';
import { cn } from '@/lib/utils';

const BASE = '/api/vocab/sentences';
const focus = 'outline-none focus-visible:ring-3 focus-visible:ring-ring/50';
// checkbox | Tiếng Nhật | Nghĩa | Chủ đề (from sm up) | menu
const COLS = 'grid grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,1fr)_2.5rem] items-center gap-3 pr-3 pl-7 sm:grid-cols-[2.5rem_minmax(0,1.4fr)_minmax(0,1.2fr)_9.5rem_2.5rem]';

interface Props {
  catalog: ReturnType<typeof useCatalog>;
  onSelect: (e: CatalogEntry) => void;
  /** Opens the Ôn tập menu with this topic ready. */
  onReviewTopic: (topicId: number) => void;
}

function Modal({ open, onOpenChange, title, children }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; children: React.ReactNode }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/40" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 space-y-4 rounded-2xl border bg-background p-6 shadow-xl outline-none">
          <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** The user's own sentences as a table: search, filter by topic, add, edit the meaning, move to a topic, delete (one or many). */
export function CatalogView({ catalog, onSelect, onReviewTopic }: Props) {
  const { entries, loading, error: loadError, page, pageCount, changing, setPage, filter, setFilter, total, setSearch } = catalog;
  const topics = useTopics();
  const [q, setQ] = useState('');
  const timer = useRef<number>(undefined);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [editing, setEditing] = useState<{ id: number; draft: string } | null>(null);
  const [adding, setAdding] = useState<{ text: string; topic: number | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [topicDialog, setTopicDialog] = useState<{ id: number | null; name: string } | null>(null); // id null = new topic
  const [deletingTopic, setDeletingTopic] = useState(false);
  const [moving, setMoving] = useState<{ ids: number[]; to: number | null } | null>(null);
  const [deleting, setDeleting] = useState<CatalogEntry[] | null>(null);
  const [local, setLocal] = useState<CatalogEntry[] | null>(null); // the dragged order, shown until the server's list is back
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const list = local ?? entries;

  useEffect(() => () => window.clearTimeout(timer.current), []);
  const onSearch = (v: string) => {
    setQ(v);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSearch(v.trim()), 300);
  };

  const topicName = (id: number | null) => topics.topics.find((t) => t.id === id)?.name ?? 'Chưa phân loại';
  const openTopic = typeof filter === 'number' ? topics.topics.find((t) => t.id === filter) : undefined;
  const totalAll = topics.topics.reduce((n, t) => n + t.count, topics.unassigned);
  const ids = new Set(entries.map((e) => e.id));
  const rows = entries.filter((e) => selected.has(e.id));
  const allOn = entries.length > 0 && rows.length === entries.length;

  // Run a change, then re-read the list and the topic counts. A failure is shown and nothing else changes.
  async function act(fn: () => Promise<unknown>, done?: string) {
    setBusy(true);
    try {
      await fn();
      await Promise.all([catalog.refresh(), topics.refresh()]);
      if (done) toast.success(done);
      return true;
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    } finally {
      setBusy(false);
      setLocal(null);
    }
  }

  // Dragging reorders within this page. The top of a page is placed "before" the row it displaced, because its predecessor is on the page before.
  function dragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const to = list.findIndex((r) => r.id === over.id);
    const next = arrayMove(list, list.findIndex((r) => r.id === active.id), to);
    setLocal(next);
    void act(() => api('PATCH', `${BASE}/${active.id}/move`, to === 0 ? { beforeId: next[1].id } : { afterId: next[to - 1].id }));
  }
  const flip = (id: number) =>
    setSelected((cur) => {
      const n = new Set(cur);
      if (!n.delete(id)) n.add(id);
      return n;
    });
  const pick = (f: typeof filter) => (setSelected(new Set()), setFilter(f));

  async function add() {
    if (!adding?.text.trim()) return;
    if (await act(() => api('POST', BASE, { text: adding.text.trim(), ...(adding.topic !== null && { topicId: adding.topic }) }), 'Đã thêm từ vựng.')) setAdding(null);
  }
  async function saveTopic() {
    if (!topicDialog?.name.trim()) return;
    try {
      if (topicDialog.id === null) pick((await topics.create(topicDialog.name)).id);
      else await topics.rename(topicDialog.id, topicDialog.name);
      setTopicDialog(null);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  async function move() {
    if (!moving) return;
    const { ids: list, to } = moving;
    if (await act(async () => { for (const id of list) await api('PATCH', `${BASE}/${id}/topic`, { topicId: to }); }, 'Đã chuyển chủ đề.')) {
      setMoving(null);
      setSelected(new Set());
    }
  }
  async function saveMeaning() {
    if (!editing) return;
    const { id, draft } = editing;
    setEditing(null);
    const row = entries.find((e) => e.id === id);
    if (row && draft.trim() && draft.trim() !== row.translation) await act(() => api('PATCH', `${BASE}/${id}`, { translation: draft.trim() }), 'Đã lưu nghĩa.');
  }

  if (loading) return <p className="text-muted-foreground">Đang tải…</p>;
  if (loadError) return <p role="alert" className="text-destructive">Không tải được danh mục: {loadError.message}</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Dropdown
          label="Lọc theo chủ đề"
          className="sm:w-64"
          value={filter === null ? '' : String(filter)}
          onChange={(v) => pick(v === '' ? null : v === 'none' ? 'none' : Number(v))}
          prefix={<><Folder className="size-4 shrink-0 text-muted-foreground" aria-hidden /><span>Chủ đề:</span></>}
          options={[
            { value: '', label: 'Tất cả', hint: String(totalAll) },
            ...topics.topics.map((t) => ({ value: String(t.id), label: t.name, hint: String(t.count) })),
            { value: 'none', label: 'Chưa phân loại', hint: String(topics.unassigned) },
          ]}
        />
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={q} onChange={(e) => onSearch(e.target.value)} maxLength={50} placeholder="Tìm từ, nghĩa, romaji…" aria-label="Tìm trong danh mục" className="h-11 rounded-xl bg-card pl-9" />
        </div>
        <Button variant="outline" className="h-11 rounded-xl px-4" onClick={() => setTopicDialog({ id: null, name: '' })}><Plus /> Chủ đề</Button>
        <Button className="h-11 rounded-xl px-4" onClick={() => setAdding({ text: '', topic: typeof filter === 'number' ? filter : null })}><Plus /> Thêm từ vựng</Button>
      </div>

      {openTopic && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Chủ đề “{openTopic.name}”:</span>
          <Button variant="outline" className="h-9" disabled={openTopic.count === 0} onClick={() => onReviewTopic(openTopic.id)}><GraduationCap /> Ôn tập</Button>
          <Button variant="outline" className="h-9" onClick={() => setTopicDialog({ id: openTopic.id, name: openTopic.name })}><Pencil /> Đổi tên</Button>
          <Button variant="outline" className="h-9 hover:text-destructive" onClick={() => setDeletingTopic(true)}><Trash2 /> Xoá chủ đề</Button>
        </div>
      )}

      {rows.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card p-3">
          <span className="flex-1 text-sm font-medium">Đã chọn {rows.length} mục</span>
          <Button variant="outline" className="h-9" onClick={() => setMoving({ ids: rows.map((r) => r.id), to: null })}><Folder /> Chuyển chủ đề</Button>
          <Button variant="outline" className="h-9 hover:text-destructive" onClick={() => setDeleting(rows)}><Trash2 /> Xoá</Button>
          <Button variant="ghost" className="h-9" onClick={() => setSelected(new Set())}>Bỏ chọn</Button>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border bg-card" aria-busy={changing}>
        <div className={cn(COLS, 'border-b bg-muted/30 py-3 text-sm font-semibold')}>
          <input
            type="checkbox"
            checked={allOn}
            onChange={(e) => setSelected(e.target.checked ? new Set(ids) : new Set())}
            aria-label="Chọn tất cả mục trong trang"
            className="size-4 accent-primary"
          />
          <span>Tiếng Nhật</span>
          <span>Nghĩa tiếng Việt</span>
          <span className="hidden sm:block">Chủ đề</span>
          <span />
        </div>
        {entries.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-12 text-center">
            <Library className="size-8 text-muted-foreground" aria-hidden />
            <p className="font-medium">{q.trim() ? 'Không có mục nào khớp' : filter === null ? 'Chưa có từ vựng nào' : 'Chưa có từ vựng nào ở đây'}</p>
            <p className="text-sm text-muted-foreground">{q.trim() ? 'Thử từ khoá khác.' : 'Bấm “Thêm từ vựng” để phân tích và lưu một câu.'}</p>
          </div>
        ) : (
          <DndContext id="catalog" sensors={sensors} collisionDetection={closestCenter} onDragEnd={dragEnd}>
          <SortableContext items={list.map((r) => r.id)} strategy={verticalListSortingStrategy}>
          <ul className="divide-y">
            {list.map((r) => (
              <SortableLi key={r.id} id={r.id} disabled={busy || changing} className={cn(COLS, 'py-2.5 hover:bg-muted/40', selected.has(r.id) && 'bg-primary/5')}>
                <input type="checkbox" checked={selected.has(r.id)} onChange={() => flip(r.id)} aria-label={`Chọn “${r.sentence}”`} className="size-4 accent-primary" />
                <button onClick={() => onSelect(r)} title="Xem phân tích từng từ" className={cn('min-w-0 rounded-lg text-left', focus)}>
                  <span lang="ja" className="font-jp block text-lg font-bold break-words">{r.sentence}</span>
                  {r.romaji && <span className="block truncate text-sm text-muted-foreground">{r.romaji}</span>}
                </button>
                {editing?.id === r.id ? (
                  <input
                    autoFocus
                    aria-label="Nghĩa của câu"
                    value={editing.draft}
                    onChange={(e) => setEditing({ id: r.id, draft: e.target.value })}
                    onBlur={saveMeaning}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void saveMeaning();
                      if (e.key === 'Escape') setEditing(null);
                    }}
                    className="h-9 w-full rounded-lg border bg-background px-2.5 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  />
                ) : (
                  <span className="min-w-0 break-words">{r.translation}</span>
                )}
                <span className="hidden sm:block">
                  <span className="inline-block max-w-full truncate rounded-lg border bg-muted/40 px-2.5 py-1 text-sm">{topicName(r.topicId)}</span>
                </span>
                <Menu.Root>
                  <Menu.Trigger aria-label={`Thao tác với “${r.sentence}”`} className={cn('grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground', focus)}>
                    <MoreHorizontal className="size-5" />
                  </Menu.Trigger>
                  <Menu.Portal>
                    <Menu.Positioner align="end" sideOffset={4} className="z-50">
                      <Menu.Popup className="min-w-44 rounded-xl border bg-popover p-1 text-popover-foreground shadow-lg outline-none">
                        {[
                          { label: 'Xem phân tích', icon: Library, run: () => onSelect(r) },
                          { label: 'Sửa nghĩa', icon: Pencil, run: () => setEditing({ id: r.id, draft: r.translation }) },
                          { label: 'Đưa lên đầu', icon: ArrowUpToLine, run: () => act(() => api('PATCH', `${BASE}/${r.id}/move`, { afterId: null }), 'Đã đưa lên đầu danh sách.') },
                          { label: 'Chuyển chủ đề', icon: Folder, run: () => setMoving({ ids: [r.id], to: r.topicId }) },
                          { label: 'Xoá', icon: Trash2, run: () => setDeleting([r]), danger: true },
                        ].map(({ label, icon: Icon, run, danger }) => (
                          <Menu.Item key={label} onClick={run} className={cn('flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm outline-none data-[highlighted]:bg-muted', danger && 'text-destructive')}>
                            <Icon className="size-4" /> {label}
                          </Menu.Item>
                        ))}
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.Root>
              </SortableLi>
            ))}
          </ul>
          </SortableContext>
          </DndContext>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm text-muted-foreground">
          <span>Hiển thị {entries.length}{total > entries.length ? ` / ${total}` : ''} mục</span>
          <Pager page={page} count={pageCount} onPage={(p) => (setSelected(new Set()), setPage(p))} disabled={changing} always />
        </div>
      </div>

      <Modal open={adding !== null} onOpenChange={(o) => !o && setAdding(null)} title="Thêm từ vựng">
        {adding && (
          <>
            <p className="text-sm text-muted-foreground">Nhập một câu (romaji, kana hoặc kanji). Câu được phân tích rồi lưu vào danh mục.</p>
            <Input
              autoFocus
              value={adding.text}
              onChange={(e) => setAdding({ ...adding, text: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && !busy && void add()}
              maxLength={300}
              placeholder="ゆっくり話してください"
              aria-label="Câu tiếng Nhật cần thêm"
              className="h-11"
            />
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Chủ đề:</span>
              <TopicSelect value={adding.topic} onChange={(t) => setAdding({ ...adding, topic: t })} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAdding(null)}>Huỷ</Button>
              <Button disabled={busy || !adding.text.trim()} onClick={add}>{busy ? 'Đang phân tích…' : 'Thêm'}</Button>
            </div>
          </>
        )}
      </Modal>

      <Modal open={topicDialog !== null} onOpenChange={(o) => !o && setTopicDialog(null)} title={topicDialog?.id === null ? 'Tạo chủ đề' : 'Đổi tên chủ đề'}>
        {topicDialog && (
          <>
            <Input
              autoFocus
              value={topicDialog.name}
              onChange={(e) => setTopicDialog({ ...topicDialog, name: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && void saveTopic()}
              maxLength={40}
              placeholder="Tên chủ đề, ví dụ: Chào hỏi"
              aria-label="Tên chủ đề"
              className="h-11"
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setTopicDialog(null)}>Huỷ</Button>
              <Button disabled={!topicDialog.name.trim()} onClick={saveTopic}>{topicDialog.id === null ? 'Tạo' : 'Lưu'}</Button>
            </div>
          </>
        )}
      </Modal>

      <Modal open={moving !== null} onOpenChange={(o) => !o && setMoving(null)} title="Chuyển chủ đề">
        {moving && (
          <>
            <p className="text-sm text-muted-foreground">Chuyển {moving.ids.length} mục sang chủ đề:</p>
            <TopicSelect value={moving.to} onChange={(to) => setMoving({ ...moving, to })} className="w-full max-w-none" />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setMoving(null)}>Huỷ</Button>
              <Button disabled={busy} onClick={move}>Chuyển</Button>
            </div>
          </>
        )}
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Xoá khỏi danh mục?"
        description={deleting ? (deleting.length === 1 ? `“${deleting[0].sentence}” sẽ bị xoá khỏi danh mục của bạn. Các từ của câu vẫn được giữ.` : `${deleting.length} mục sẽ bị xoá khỏi danh mục của bạn.`) : ''}
        confirmLabel="Xoá"
        onConfirm={() => {
          const list = deleting ?? [];
          void act(async () => {
            for (const r of list) await api('DELETE', `${BASE}/${r.id}`);
            setSelected(new Set());
          }, list.length === 1 ? 'Đã xoá.' : `Đã xoá ${list.length} mục.`);
        }}
      />
      <ConfirmDialog
        open={deletingTopic}
        onOpenChange={setDeletingTopic}
        title="Xoá chủ đề?"
        description={openTopic ? `Chủ đề “${openTopic.name}” sẽ bị xoá. ${openTopic.count} câu trong đó vẫn được giữ, chuyển sang Chưa phân loại.` : ''}
        confirmLabel="Xoá"
        onConfirm={async () => {
          if (!openTopic) return;
          try {
            await topics.remove(openTopic.id);
            pick(null);
            toast.success('Đã xoá chủ đề.');
          } catch (e) {
            toast.error((e as Error).message);
          }
        }}
      />
    </div>
  );
}

/** A table row with a drag handle on its left edge (the grid columns are the row's own, so the handle sits outside the flow). */
function SortableLi({ id, disabled, className, children }: { id: number; disabled: boolean; className: string; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id, disabled });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} className={cn('relative', className, isDragging && 'z-10 bg-card shadow-lg')}>
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        disabled={disabled}
        aria-label="Kéo để đổi vị trí"
        className={cn('absolute top-1/2 left-1.5 -translate-y-1/2 cursor-grab touch-none rounded p-0.5 text-muted-foreground hover:text-foreground active:cursor-grabbing disabled:cursor-default disabled:opacity-40', focus)}
      >
        <GripVertical className="size-4" />
      </button>
      {children}
    </li>
  );
}
