'use client';
import { useState } from 'react';
import { toast } from 'sonner';
import { useSWRConfig } from 'swr';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { label, useUser } from '@/lib/auth';

/** Signed-in user: change display name, and (password accounts only) the password. */
export function AccountSettings() {
  const { user } = useUser();
  const { mutate } = useSWRConfig();
  const [busy, setBusy] = useState(false);
  if (!user) return null;

  // Runs one request from a form; `done` resets it and tells the user.
  async function submit(e: React.FormEvent<HTMLFormElement>, call: (f: FormData) => Promise<unknown>, ok: string) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    try {
      await call(new FormData(form));
      toast.success(ok);
      if (form.dataset.reset) form.reset();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <form
        onSubmit={(e) => submit(e, async (f) => { await api('PATCH', '/api/me/profile', { name: String(f.get('name')).trim() }); await mutate('/api/auth/me'); }, 'Đã đổi tên hiển thị.')}
        className="space-y-3"
      >
        <label className="block space-y-1.5 text-sm font-medium">
          Tên hiển thị
          <Input key={user.name ?? ''} name="name" defaultValue={label(user)} required maxLength={50} className="h-10 font-normal" />
        </label>
        <Button type="submit" disabled={busy}>Lưu tên</Button>
      </form>

      {user.username && (
        <form
          data-reset="1"
          onSubmit={(e) => submit(e, (f) => api('PATCH', '/api/me/password', { current: f.get('current'), password: f.get('password') }), 'Đã đổi mật khẩu.')}
          className="space-y-3"
        >
          <label className="block space-y-1.5 text-sm font-medium">
            Mật khẩu hiện tại
            <Input name="current" type="password" autoComplete="current-password" required maxLength={128} className="h-10 font-normal" />
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            Mật khẩu mới
            <Input name="password" type="password" autoComplete="new-password" required minLength={6} maxLength={128} className="h-10 font-normal" />
            <span className="block text-xs font-normal text-muted-foreground">Tối thiểu 6 ký tự.</span>
          </label>
          <Button type="submit" disabled={busy}>Đổi mật khẩu</Button>
        </form>
      )}
    </div>
  );
}
