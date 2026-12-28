'use client';
import { useState } from 'react';
import useSWR from 'swr';
import { Pager } from '@/components/pager';
import { getJson } from '@/lib/api';
import { label, useUser, type User } from '@/lib/auth';
import { describeAgent } from '@/lib/ua';

interface Entry {
  id: number;
  action: string;
  target: string | null;
  detail: Record<string, unknown> | null;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
  user: Pick<User, 'id' | 'name' | 'username' | 'email'> | null;
}

interface Page {
  items: Entry[];
  total: number;
  page: number;
  pageSize: number;
}

const ACTIONS: Record<string, string> = {
  login: 'Đăng nhập',
  login_google: 'Đăng nhập Google',
  login_failed: 'Đăng nhập thất bại',
  register: 'Đăng ký',
  password_reset: 'Cấp lại mật khẩu',
  role_change: 'Đổi vai trò',
  word_edit: 'Sửa từ',
  item_edit: 'Sửa thẻ',
  item_add: 'Thêm thẻ',
  item_remove: 'Xoá thẻ',
  sentence_add: 'Thêm câu',
  sentence_remove: 'Xoá câu',
  sentence_move: 'Di chuyển câu',
  translation_edit: 'Sửa bản dịch',
  topic_add: 'Thêm chủ đề',
  topic_edit: 'Đổi tên chủ đề',
  topic_remove: 'Xoá chủ đề',
  topic_cast: 'Phân vai hội thoại',
  sentence_topic: 'Chuyển câu sang chủ đề',
};

/** Admin-only: who did what, from which IP and browser. Entries are kept for 30 days. */
export function AuditAdmin() {
  const { user: me } = useUser();
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const isAdmin = me?.role === 'admin';
  const { data, error, isValidating } = useSWR<Page>(
    isAdmin ? `/api/admin/audit?${new URLSearchParams({ ...(action && { action }), page: String(page) })}` : null,
    getJson<Page>,
    { keepPreviousData: true },
  );
  const items = data?.items ?? [];
  const pageCount = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  if (!isAdmin) return null;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Nhật ký thao tác</h2>
        <select value={action} onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }} aria-label="Lọc theo hành động" className="h-9 rounded-lg border bg-background px-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <option value="">Tất cả hành động</option>
          {Object.entries(ACTIONS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
      </div>
      <p className="text-sm text-muted-foreground">Ghi lại giờ, tài khoản, IP và trình duyệt của mỗi thao tác. Nhật ký tự xoá sau 30 ngày.</p>
      {error && <p role="alert" className="text-sm text-destructive">Không tải được nhật ký: {(error as Error).message}</p>}
      <ul className="divide-y rounded-2xl border bg-card text-sm">
        {items.map((e) => (
          <li key={e.id} className="grid gap-x-4 gap-y-0.5 p-3 sm:grid-cols-[11rem_1fr_auto]">
            <time dateTime={e.createdAt} className="text-muted-foreground">{new Date(e.createdAt).toLocaleString('vi-VN')}</time>
            <span className="min-w-0">
              <span className={e.action === 'login_failed' ? 'font-medium text-destructive' : 'font-medium'}>{ACTIONS[e.action] ?? e.action}</span>
              {' · '}
              <span>{e.user ? label(e.user) : 'Khách'}</span>
              {e.target && <span className="block truncate text-xs text-muted-foreground">{e.target}</span>}
            </span>
            <span className="text-xs text-muted-foreground sm:text-right">
              {e.ip ?? '?'}
              <span className="block">{describeAgent(e.userAgent)}</span>
            </span>
          </li>
        ))}
        {!items.length && !error && <li className="p-4 text-muted-foreground">Chưa có thao tác nào.</li>}
      </ul>
      <Pager page={page} count={pageCount} onPage={setPage} disabled={isValidating} />
    </div>
  );
}
