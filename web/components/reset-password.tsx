'use client';
import { Dialog } from '@base-ui/react/dialog';
import { KeyRound } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { label, type User } from '@/lib/auth';

/** Admin-only: set a new password for a user who forgot theirs. */
export function ResetPassword({ u }: { u: User }) {
  const [open, setOpen] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get('password'));
    try {
      await api('PATCH', `/api/admin/users/${u.id}/password`, { password });
      toast.success(`Đã đặt mật khẩu mới cho ${label(u)}. Hãy gửi mật khẩu này cho họ.`);
      setOpen(false);
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        aria-label={`Đặt lại mật khẩu cho ${label(u)}`}
        title="Đặt lại mật khẩu"
        className="rounded-lg p-2 text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <KeyRound className="size-4" />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-foreground/40" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-3xl border bg-card p-6 shadow-xl outline-none">
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1">
              <Dialog.Title className="text-lg font-semibold">Đặt lại mật khẩu</Dialog.Title>
              <Dialog.Description className="text-sm break-words text-muted-foreground">Mật khẩu cũ của {label(u)} sẽ không dùng được nữa.</Dialog.Description>
            </div>
            <label className="block space-y-1.5 text-sm font-medium">
              Mật khẩu mới
              <Input name="password" type="text" autoComplete="off" required minLength={6} maxLength={128} className="h-10 font-normal" />
            </label>
            <div className="flex justify-end gap-2">
              <Dialog.Close render={<Button type="button" variant="outline" />}>Huỷ</Dialog.Close>
              <Button type="submit">Đặt mật khẩu</Button>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
