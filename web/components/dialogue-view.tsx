'use client';
import { useEffect, useRef, useState } from 'react';
import { DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { MessagesSquare, Pencil, Play, Sparkles, Square, UserRound, GripVertical } from 'lucide-react';
import { toast } from 'sonner';
import useSWR from 'swr';
import { SignInPrompt } from '@/components/sign-in-prompt';
import { Button } from '@/components/ui/button';
import { Dropdown } from '@/components/ui/dropdown';
import { api, getJson } from '@/lib/api';
import { useUser } from '@/lib/auth';
import type { CatalogEntry } from '@/lib/catalog';
import { speak, speakAsync } from '@/lib/speak';
import { useTopics, type Cast } from '@/lib/topics';
import { cn } from '@/lib/utils';

const MAX_PAGES = 10; // 200 lines is far more than any dialogue
const RATES = [0.75, 1, 1.25];

// Until the topic is cast (by the AI or by hand) two speakers take turns.
const DEFAULT_SPEAKERS: Cast['speakers'] = [
  { name: 'A', emoji: '👩' },
  { name: 'B', emoji: '🧑' },
];
// One look per speaker: the colour bar, the name and the avatar tile.
const LOOKS = [
  { bar: 'border-l-pink-400', name: 'text-pink-500 dark:text-pink-300', tile: 'bg-pink-200' },
  { bar: 'border-l-amber-400', name: 'text-amber-600 dark:text-amber-300', tile: 'bg-amber-200' },
  { bar: 'border-l-sky-400', name: 'text-sky-600 dark:text-sky-300', tile: 'bg-sky-200' },
  { bar: 'border-l-emerald-400', name: 'text-emerald-600 dark:text-emerald-300', tile: 'bg-emerald-200' },
];

/** The topic's sentences in the order the user arranged them in the catalog (`none` = Chưa phân loại). */
async function loadTopic(topic: string): Promise<CatalogEntry[]> {
  const lines: CatalogEntry[] = [];
  for (let p = 1; p <= MAX_PAGES; p++) {
    const page = await getJson<{ items: CatalogEntry[]; total: number }>(`/api/vocab/sentences?page=${p}&topicId=${topic}`);
    lines.push(...page.items);
    if (!page.items.length || lines.length >= page.total) break;
  }
  return lines;
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center justify-between gap-3 rounded-lg py-1 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
      {label}
      <span className={cn('relative h-6 w-11 rounded-full transition-colors', on ? 'bg-(--shu)' : 'bg-muted')}>
        <span className={cn('absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none', on && 'translate-x-5')} />
      </span>
    </button>
  );
}

/** One dialogue line; the grip on its right edge drags it to a new place in the conversation. */
function Line({ id, look, className, children, grip }: { id: number; look: (typeof LOOKS)[number]; className?: string; children: React.ReactNode; grip: boolean }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: !grip });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('flex items-center gap-3 rounded-xl border border-l-4 bg-background p-3', look.bar, className, isDragging && 'relative z-10 shadow-lg')}
    >
      {children}
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        disabled={!grip}
        aria-label="Kéo để đổi thứ tự câu"
        className="shrink-0 cursor-grab touch-none rounded p-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing disabled:opacity-40"
      >
        <GripVertical className="size-5" />
      </button>
    </li>
  );
}

/** The Hội thoại menu: a topic's sentences, in the user's order, as a conversation between the topic's speakers. */
export function DialogueView({ onReordered }: { onReordered?: () => void }) {
  const { user, loading: userLoading } = useUser();
  const { topics, unassigned, castWithAi, saveCast } = useTopics();
  const [picked, setPicked] = useState<string | null>(null);
  const [casting, setCasting] = useState(false);
  const [reorder, setReorder] = useState(false); // let the AI also put the lines in the right order
  const [editing, setEditing] = useState<number | null>(null); // speaker whose name is being edited
  const [romaji, setRomaji] = useState(true);
  const [translation, setTranslation] = useState(true);
  const [rate, setRate] = useState(1);
  const [playing, setPlaying] = useState<number | null>(null); // the line being read by "Nghe toàn bộ"
  const run = useRef(0); // a new run, or a stop, invalidates the one in progress
  const [local, setLocal] = useState<typeof lines>(undefined); // the dragged order, shown until the server's list is back
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const topic = picked ?? (topics[0] ? String(topics[0].id) : unassigned > 0 ? 'none' : null);
  const { data: lines, error, isLoading, mutate } = useSWR(user && topic ? (['dialogue', user.id, topic] as const) : null, ([, , t]) => loadTopic(t));
  useEffect(() => () => void (run.current++, typeof speechSynthesis !== 'undefined' && speechSynthesis.cancel()), []);

  const topicId = topic === 'none' || topic === null ? null : Number(topic);
  const cast = topics.find((t) => t.id === topicId)?.cast ?? null;
  const speakers = cast?.speakers ?? DEFAULT_SPEAKERS;
  const list = local ?? lines ?? [];
  const who = (l: CatalogEntry, i: number) => cast?.by[l.id] ?? i % speakers.length;

  function stop() {
    run.current++;
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    setPlaying(null);
  }
  async function playAll() {
    if (playing !== null) return stop();
    const id = ++run.current;
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    for (let i = 0; i < list.length; i++) {
      if (run.current !== id) return;
      setPlaying(i);
      await speakAsync(list[i].sentence, rate);
    }
    if (run.current === id) setPlaying(null);
  }
  function pick(t: string) {
    stop();
    setEditing(null);
    setPicked(t);
  }

  async function runCast() {
    if (topicId === null) return;
    setCasting(true);
    try {
      const reordered = await castWithAi(topicId, reorder);
      if (reordered) {
        await mutate();
        onReordered?.();
      }
      if (!reorder) toast.success('Đã phân vai xong.');
      else if (reordered) toast.success('Đã phân vai và sắp xếp lại thứ tự.');
      else toast.warning('Đã phân vai, nhưng AI chưa sắp xếp được nên thứ tự được giữ nguyên.');
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setCasting(false);
    }
  }
  async function rename(i: number, value: string) {
    setEditing(null);
    const name = value.trim();
    if (topicId === null || !name || name === speakers[i].name) return;
    try {
      await saveCast(topicId, { speakers: speakers.map((s, j) => (j === i ? { ...s, name } : s)), by: cast?.by ?? {} });
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  // The whole topic is loaded, so a line always has a neighbour to be placed after; at the very top it goes before the old first line.
  async function dragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const to = list.findIndex((l) => l.id === over.id);
    const next = arrayMove(list, list.findIndex((l) => l.id === active.id), to);
    setLocal(next);
    try {
      await api('PATCH', `/api/vocab/sentences/${active.id}/move`, to === 0 ? { beforeId: next[1].id } : { afterId: next[to - 1].id });
      await mutate();
      onReordered?.();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLocal(undefined);
    }
  }

  if (userLoading) return null;
  if (!user) return <SignInPrompt what="hội thoại" />;
  if (!topic) return <p className="text-muted-foreground">Chưa có chủ đề nào. Tạo chủ đề và thêm câu ở Danh mục từ vựng trước.</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Dropdown
          label="Chủ đề của hội thoại"
          className="sm:w-72"
          value={topic}
          onChange={pick}
          prefix={<MessagesSquare className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
          options={[
            ...topics.map((t) => ({ value: String(t.id), label: t.name, hint: String(t.count) })),
            { value: 'none', label: 'Chưa phân loại', hint: String(unassigned) },
          ]}
        />
        <Button variant="outline" className="h-11 rounded-xl" disabled={list.length === 0} onClick={playAll}>
          {playing !== null ? <Square className="fill-current" /> : <Play className="fill-current text-(--shu)" />}
          {playing !== null ? 'Dừng' : 'Nghe toàn bộ'}
        </Button>
        <div role="radiogroup" aria-label="Tốc độ đọc" className="flex h-11 items-center rounded-xl border bg-card p-1">
          {RATES.map((r) => (
            <button key={r} role="radio" aria-checked={rate === r} onClick={() => setRate(r)} className="h-full rounded-lg px-3 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-checked:bg-primary aria-checked:text-primary-foreground">
              {r}×
            </button>
          ))}
        </div>
        {topicId !== null && (
          <div className="ml-auto flex flex-wrap items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm" title="AI đọc nội dung rồi xếp các câu theo đúng thứ tự một cuộc hội thoại. Thứ tự hiện tại sẽ bị thay.">
              <input type="checkbox" checked={reorder} onChange={(e) => setReorder(e.target.checked)} className="size-4 accent-primary" />
              Sắp xếp lại thứ tự
            </label>
            <Button variant="outline" className="h-11 rounded-xl border-(--shu)/60 text-(--shu)" disabled={casting || list.length < 2} onClick={runCast}>
              <Sparkles /> {casting ? 'Đang phân vai…' : cast ? 'Phân vai lại bằng AI' : 'Phân vai bằng AI'}
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <aside className="space-y-4 self-start rounded-2xl border bg-card p-4">
          <h2 className="flex items-center gap-2 font-semibold"><UserRound className="size-5" aria-hidden /> Nhân vật</h2>
          <ul className="space-y-2">
            {speakers.map((s, i) => (
              <li key={`${i}-${s.name}`} className="flex items-center gap-3 rounded-xl border bg-background p-2.5">
                <span aria-hidden className={cn('grid size-11 shrink-0 place-items-center rounded-xl text-2xl', LOOKS[i % LOOKS.length].tile)}>{s.emoji}</span>
                {editing === i ? (
                  <input
                    autoFocus
                    defaultValue={s.name}
                    maxLength={20}
                    aria-label={`Tên nhân vật ${i + 1}`}
                    onBlur={(e) => rename(i, e.target.value)}
                    onKeyDown={(e) => (e.key === 'Enter' && e.currentTarget.blur()) || (e.key === 'Escape' && setEditing(null))}
                    className="h-9 min-w-0 flex-1 rounded-lg border bg-background px-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  />
                ) : (
                  <span className={cn('min-w-0 flex-1 truncate font-semibold', LOOKS[i % LOOKS.length].name)}>{s.name}</span>
                )}
                {topicId !== null && editing !== i && (
                  <button type="button" onClick={() => setEditing(i)} aria-label={`Sửa tên ${s.name}`} className="grid size-8 place-items-center rounded-lg text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
                    <Pencil className="size-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
          <div className="space-y-1 border-t pt-3">
            <Toggle label="Hiện romaji" on={romaji} onChange={setRomaji} />
            <Toggle label="Hiện bản dịch" on={translation} onChange={setTranslation} />
          </div>
          {topicId === null && <p className="text-xs text-muted-foreground">Chủ đề “Chưa phân loại” chưa phân vai hay sửa tên được.</p>}
        </aside>

        <section className="rounded-2xl border bg-card p-4">
          <h2 className="mb-3 flex items-center gap-2 font-semibold"><MessagesSquare className="size-5" aria-hidden /> Nội dung hội thoại</h2>
          {error && <p role="alert" className="text-destructive">Không tải được hội thoại: {error.message}</p>}
          {isLoading && <p className="text-muted-foreground">Đang tải…</p>}
          {lines && lines.length === 0 && <p className="text-muted-foreground">Chủ đề này chưa có câu nào.</p>}
          <DndContext id="dialogue" sensors={sensors} collisionDetection={closestCenter} onDragEnd={dragEnd}>
            <SortableContext items={list.map((l) => l.id)} strategy={verticalListSortingStrategy}>
              <ol className="space-y-2.5">
                {list.map((l, i) => {
                  const k = who(l, i);
                  const s = speakers[k];
                  const look = LOOKS[k % LOOKS.length];
                  return (
                    <Line key={l.id} id={l.id} look={look} grip={local === undefined} className={playing === i ? 'ring-2 ring-(--shu)/60' : undefined}>
                      <span aria-hidden className={cn('grid size-12 shrink-0 place-items-center rounded-xl text-3xl', look.tile)}>{s.emoji}</span>
                      <span className={cn('hidden w-20 shrink-0 truncate font-semibold sm:block', look.name)}>{s.name}</span>
                      <span aria-hidden className="hidden h-10 w-px shrink-0 bg-border sm:block" />
                      <div className="min-w-0 flex-1">
                        <p lang="ja" className="font-jp text-lg font-bold break-words">{l.sentence}</p>
                        {romaji && l.romaji && <p className="text-sm text-muted-foreground">{l.romaji}</p>}
                        {translation && <p className="text-sm">{l.translation}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => (stop(), speak(l.sentence, rate))}
                        aria-label={`Nghe “${l.sentence}”`}
                        className="grid size-10 shrink-0 place-items-center rounded-full bg-(--shu) text-white outline-none hover:opacity-90 focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        <Play className="size-4 fill-current" />
                      </button>
                    </Line>
                  );
                })}
              </ol>
            </SortableContext>
          </DndContext>
        </section>
      </div>
    </div>
  );
}
