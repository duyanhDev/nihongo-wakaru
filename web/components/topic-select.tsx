'use client';
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dropdown } from '@/components/ui/dropdown';
import { Input } from '@/components/ui/input';
import { useTopics } from '@/lib/topics';
import { cn } from '@/lib/utils';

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
    <Dropdown
      label={label}
      className={cn("h-9 w-48", className)}
      value={value === null ? "" : String(value)}
      onChange={(v) => onChange(v === "" ? null : Number(v))}
      options={[{ value: "", label: noneLabel }, ...topics.map((t) => ({ value: String(t.id), label: t.name }))]}
      footer={(close) => (
        <button type="button" onClick={() => (close(), setMaking(true))} className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-primary outline-none hover:bg-muted focus-visible:bg-muted">
          <Plus className="size-4" aria-hidden /> Tạo chủ đề mới
        </button>
      )}
    />
  );
}
