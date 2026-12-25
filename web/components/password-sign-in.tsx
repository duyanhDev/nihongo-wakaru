'use client';
import { Dialog } from '@base-ui/react/dialog';
import { GoogleLogin } from '@react-oauth/google';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useUser } from '@/lib/auth';
import { cn } from '@/lib/utils';

type Mode = 'login' | 'register';
const COPY: Record<Mode, { kana: string; seal: string; submit: string }> = {
  login: { kana: 'おかえり', seal: '入', submit: 'Đăng nhập' },
  register: { kana: 'はじめまして', seal: '新', submit: 'Tạo tài khoản' },
};

/** The one sign-in entry: username + password, or Google. Forgotten passwords are reset by an admin. */
export function SignInDialog({ compact }: { compact?: boolean }) {
  const { signIn, login } = useUser();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>('login');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const c = COPY[mode];

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    try {
      await signIn(mode, String(f.get('username')).trim(), String(f.get('password')));
      setOpen(false);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger render={<Button size={compact ? 'icon' : 'lg'} className={cn(!compact && 'h-10 w-full')} aria-label="Đăng nhập" title="Đăng nhập" />}>
        <LogIn className="size-4" />
        {!compact && 'Đăng nhập'}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-foreground/40" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 w-[min(25rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-3xl border bg-card p-7 shadow-xl outline-none">
          <div className="flex items-start justify-between gap-4">
            <Dialog.Title className="font-jp text-[2rem] leading-tight font-black text-primary">{c.kana}</Dialog.Title>
            <span key={mode} aria-hidden className="seal grid size-12 shrink-0 place-items-center rounded-md border-2 border-shu font-jp text-2xl font-black text-shu">
              {c.seal}
            </span>
          </div>

          <div role="tablist" className="mt-5 grid grid-cols-2 border-b">
            {(['login', 'register'] as const).map((m) => (
              <button
                key={m}
                role="tab"
                type="button"
                aria-selected={mode === m}
                onClick={() => setMode(m)}
                className={cn(
                  '-mb-px border-b-2 py-2 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                  mode === m ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                {COPY[m].submit}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-5 space-y-4">
            <label className="block space-y-1.5 text-sm font-medium">
              Tên đăng nhập
              <Input name="username" autoComplete="username" required minLength={3} maxLength={32} pattern="[A-Za-z0-9_.\-]+" title="3–32 ký tự: chữ, số, _ . -" className="h-10 font-normal" />
            </label>
            <label className="block space-y-1.5 text-sm font-medium">
              Mật khẩu
              <span className="relative block">
                <Input name="password" type={show ? 'text' : 'password'} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} required minLength={6} maxLength={128} className="h-10 pr-10 font-normal" />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </span>
              {mode === 'register' && <span className="block text-xs font-normal text-muted-foreground">Tối thiểu 6 ký tự.</span>}
            </label>
            <Button type="submit" size="lg" className="h-10 w-full" disabled={busy}>{c.submit}</Button>
            {mode === 'login' && <p className="text-xs text-muted-foreground">Quên mật khẩu? Nhờ quản trị viên cấp lại mật khẩu mới.</p>}
          </form>

          <p className="mt-4 text-xs text-muted-foreground">Để bảo mật, hệ thống ghi nhật ký thao tác (giờ, địa chỉ IP, trình duyệt) trong 30 ngày.</p>

          {process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && (
            <div className="mt-5 flex flex-col items-center gap-3 border-t pt-5">
              <span className="text-xs text-muted-foreground">Hoặc dùng tài khoản Google</span>
              <GoogleLogin
                shape="pill"
                text="signin_with"
                onSuccess={({ credential }) => {
                  if (credential) login(credential).then(() => setOpen(false), (e: Error) => toast.error(e.message));
                }}
                onError={() => toast.error('Đăng nhập Google không thành công.')}
              />
            </div>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
