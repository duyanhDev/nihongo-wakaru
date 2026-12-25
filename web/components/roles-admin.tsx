'use client';
import { toast } from 'sonner';
import useSWR from 'swr';
import { api, getJson } from '@/lib/api';
import { ResetPassword } from '@/components/reset-password';
import { label, useUser, type Role, type User } from '@/lib/auth';

const KEY = '/api/admin/users';
const LABEL: Record<Role, string> = { user: 'Người dùng', editor: 'Biên tập viên', admin: 'Quản trị viên' };

/** Admins decide who may edit the shared words. Renders nothing for everyone else. */
export function RolesAdmin() {
  const { user: me } = useUser();
  const { data, error, mutate } = useSWR<User[]>(me?.role === 'admin' ? KEY : null, getJson<User[]>);
  if (me?.role !== 'admin') return null;

  const setRole = (u: User, role: Role) =>
    mutate(async (list) => (await api('PATCH', `${KEY}/${u.id}/role`, { role }), list?.map((x) => (x.id === u.id ? { ...x, role } : x))), {
      optimisticData: (list) => list?.map((x) => (x.id === u.id ? { ...x, role } : x)) ?? [],
      rollbackOnError: true,
      revalidate: false,
    }).then(() => toast.success(`Đã đổi vai trò của ${label(u)}.`), (e: Error) => void toast.error(e.message));

  return (
    <div className="space-y-3">
      <h2 className="font-semibold">Quản lý quyền</h2>
      <p className="text-sm text-muted-foreground">Biên tập viên và quản trị viên được sửa nghĩa của từ và bản dịch của câu, bản sửa áp dụng cho mọi người.</p>
      {error && <p role="alert" className="text-sm text-destructive">Không tải được danh sách: {error.message}</p>}
      <ul className="divide-y rounded-2xl border bg-card">
        {data?.map((u) => (
          <li key={u.id} className="flex items-center gap-3 p-3">
            <span className="min-w-0 flex-1 text-sm">
              <span className="block truncate font-medium">{label(u)}</span>
              <span className="block truncate text-xs text-muted-foreground">{u.username ?? u.email}</span>
            </span>
            {u.username && <ResetPassword u={u} />}
            <select
              value={u.role}
              disabled={u.id === me.id}
              title={u.id === me.id ? 'Không thể đổi vai trò của chính mình' : undefined}
              aria-label={`Vai trò của ${label(u)}`}
              onChange={(e) => setRole(u, e.target.value as Role)}
              className="h-9 rounded-lg border bg-background px-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
            >
              {(Object.keys(LABEL) as Role[]).map((r) => (
                <option key={r} value={r}>{LABEL[r]}</option>
              ))}
            </select>
          </li>
        ))}
      </ul>
    </div>
  );
}
