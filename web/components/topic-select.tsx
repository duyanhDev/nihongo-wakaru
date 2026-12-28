'use client';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useTopics } from '@/lib/topics';
import { cn } from '@/lib/utils';

const NEW = '__new';

/** Pick a topic, or make one on the spot ("+ Tạo chủ đề mới…"). `null` = no topic. */
export function TopicSelect({ value, onChange, noneLabel = 'Chưa phân loại', label = 'Chủ đề', className }: { value: number | null; onChange: (id: number | null) => void; noneLabel?: string; label?: string; className?: string }) {
  const { topics, create } = useTopics();
  const [making, setMaking] = useState(false);
  const [name, setName] = useState('');

  async function make(e: React.FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!name.trim()) return;
    try {
      onChange((await create(name)).id);
      setName('');
      setMaking(false);
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  if (making)
    return (
      <form onSubmit={make} className="flex gap-2">
        <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Tên chủ đề mới" aria-label="Tên chủ đề mới" className="h-9 w-44" onKeyDown={(e) => e.key === 'Escape' && setMaking(false)} />
        <Button type="submit" className="h-9">Tạo</Button>
        <Button type="button" variant="outline" className="h-9" onClick={() => setMaking(false)}>Huỷ</Button>
      </form>
    );
  return (
    <select
      aria-label={label}
      value={value ?? ''}
      onChange={(e) => (e.target.value === NEW ? setMaking(true) : onChange(e.target.value === '' ? null : Number(e.target.value)))}
      className={cn('h-9 max-w-48 rounded-lg border bg-card px-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50', className)}
    >
      <option value="">{noneLabel}</option>
      {topics.map((t) => (
        <option key={t.id} value={t.id}>{t.name}</option>
      ))}
      <option value={NEW}>+ Tạo chủ đề mới…</option>
    </select>
  );
}
