'use client';
import { useState } from 'react';
import { BookMarked, Layers, ListChecks, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useUser } from '@/lib/auth';
import { useSavedWords } from '@/lib/saved-words';
import { SignInPrompt } from '@/components/sign-in-prompt';
import { Flashcards, Quiz } from '@/components/study';

const TABS = [
  { id: 'list', label: 'Danh sách', icon: BookMarked },
  { id: 'cards', label: 'Flashcard', icon: Layers },
  { id: 'quiz', label: 'Trắc nghiệm', icon: ListChecks },
] as const;

export function SavedView() {
  const { user, loading } = useUser();
  const { words, remove } = useSavedWords();
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('list');
  const [round, setRound] = useState(0); // bumping the key remounts a study session with a fresh shuffle
  const restart = () => setRound((r) => r + 1);
  const minWords = tab === 'quiz' ? 2 : 1;

  if (loading) return null;
  if (!user) return <SignInPrompt what="từ vựng đã lưu" />;

  return (
    <div className="space-y-6">
      <div role="tablist" aria-label="Chế độ học" className="inline-flex rounded-xl border bg-card p-1">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              'inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
              tab === id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon className="size-4" /> {label}
          </button>
        ))}
      </div>

      {words.length < minWords ? (
        <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed p-12 text-center">
          <BookMarked className="size-8 text-muted-foreground" aria-hidden />
          <p className="font-medium">{words.length === 0 ? 'Chưa có từ nào được lưu' : 'Cần ít nhất 2 từ để làm trắc nghiệm'}</p>
          <p className="text-sm text-muted-foreground">Bấm biểu tượng đánh dấu trên thẻ từ ở mục Phân tích câu để lưu từ.</p>
        </div>
      ) : tab === 'list' ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {words.map((w) => (
            <li key={`${w.surface}|${w.dictionary_form}`} data-pos={w.part_of_speech_color} className="pos-tint flex items-center gap-3 rounded-2xl border p-4">
              <div className="min-w-0 flex-1">
                <div lang="ja" className="font-jp text-2xl font-black">{w.kanji ?? w.kana}</div>
                <div className="truncate text-sm text-muted-foreground">{w.kanji ? `${w.kana} · ` : ''}{w.romaji}</div>
                <div className="font-semibold">{w.meaning_vi}</div>
              </div>
              <button
                aria-label={`Bỏ lưu ${w.kanji ?? w.kana}`}
                onClick={() => remove(w)}
                className="rounded-lg p-2 text-muted-foreground outline-none hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : tab === 'cards' ? (
        <Flashcards key={round} words={words} onRestart={restart} />
      ) : (
        <Quiz key={round} words={words} onRestart={restart} />
      )}
    </div>
  );
}
