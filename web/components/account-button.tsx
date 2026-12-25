'use client';
import { GoogleLogin } from '@react-oauth/google';
import { LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { useUser } from '@/lib/auth';
import { cn } from '@/lib/utils';

/** Sign in with Google, or show who is signed in. `compact` = icon only, for the collapsed sidebar. */
export function AccountButton({ compact, className }: { compact?: boolean; className?: string }) {
  const { user, loading, login, logout } = useUser();

  if (loading) return <div className={cn('h-10', className)} aria-hidden />;

  if (user) {
    const name = user.name ?? user.email;
    return (
      <div className={cn('flex items-center gap-3', compact && 'flex-col', className)}>
        {user.picture ? (
          // eslint-disable-next-line @next/next/no-img-element -- Google avatar, tiny, from a host we do not control
          <img src={user.picture} alt="" referrerPolicy="no-referrer" className="size-9 shrink-0 rounded-full" />
        ) : (
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{name[0]?.toUpperCase()}</span>
        )}
        {!compact && (
          <span className="min-w-0 flex-1 text-sm">
            <span className="block truncate font-medium">{name}</span>
            <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
          </span>
        )}
        <button
          onClick={() => logout()}
          aria-label="Đăng xuất"
          title="Đăng xuất"
          className="rounded-lg p-2 text-muted-foreground outline-none hover:bg-sidebar-accent/60 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <LogOut className="size-4" />
        </button>
      </div>
    );
  }

  if (!process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID) {
    return <p className={cn('text-xs text-muted-foreground', className)}>Chưa cấu hình đăng nhập Google.</p>;
  }
  return (
    <div className={className}>
      <GoogleLogin
        type={compact ? 'icon' : 'standard'}
        shape="pill"
        text="signin_with"
        width={compact ? undefined : 216}
        onSuccess={({ credential }) => {
          if (credential) login(credential).catch((e: Error) => toast.error(e.message));
        }}
        onError={() => toast.error('Đăng nhập Google không thành công.')}
      />
    </div>
  );
}
