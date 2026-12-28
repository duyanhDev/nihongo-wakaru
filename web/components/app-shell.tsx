'use client';
import { useState, type ReactNode } from 'react';
import { Bookmark, GraduationCap, Layers, Library, MessagesSquare, Moon, PanelLeftClose, PanelLeftOpen, Settings, Sun, type LucideIcon } from 'lucide-react';
import { AccountButton } from '@/components/account-button';
import { cn } from '@/lib/utils';
import { toggleTheme, useTheme } from '@/lib/theme';

export type View = 'analyze' | 'saved' | 'catalog' | 'review' | 'dialogue' | 'settings';

const NAV: { id: View; label: string; short: string; icon: LucideIcon }[] = [
  { id: 'analyze', label: 'Phân tích câu', short: 'Phân tích', icon: Layers },
  { id: 'saved', label: 'Từ vựng đã lưu', short: 'Đã lưu', icon: Bookmark },
  { id: 'catalog', label: 'Danh mục từ vựng', short: 'Danh mục', icon: Library },
  { id: 'review', label: 'Ôn tập', short: 'Ôn tập', icon: GraduationCap },
  { id: 'dialogue', label: 'Hội thoại', short: 'Hội thoại', icon: MessagesSquare },
  { id: 'settings', label: 'Cài đặt', short: 'Cài đặt', icon: Settings },
];

interface Props {
  view: View;
  onNavigate: (id: View) => void;
  savedCount: number;
  children: ReactNode;
}

export function AppShell({ view, onNavigate, savedCount, children }: Props) {
  useTheme();
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className={cn('flex min-h-screen flex-col transition-[padding] duration-200 motion-reduce:transition-none', collapsed ? 'lg:pl-20' : 'lg:pl-64')}>
      <aside className={cn('fixed inset-y-0 left-0 z-30 hidden flex-col border-r bg-sidebar transition-[width] duration-200 motion-reduce:transition-none lg:flex', collapsed ? 'w-20 items-center p-3' : 'w-64 p-5')}>
        <div className={cn('mb-8 flex items-center', collapsed ? 'flex-col gap-3' : 'gap-3')}>
          {/* hanko seal: the only vermilion in the app */}
          <span lang="ja" aria-hidden className="font-jp grid size-10 place-items-center rounded-lg bg-(--shu) text-xl font-black text-white">言</span>
          {!collapsed && <span className="flex-1 text-2xl font-bold tracking-tight">IFS</span>}
          <button
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Mở menu' : 'Đóng menu'}
            aria-expanded={!collapsed}
            className="rounded-lg p-2 text-muted-foreground outline-none hover:bg-sidebar-accent/60 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {collapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
          </button>
        </div>
        <nav aria-label="Chính" className={cn('flex flex-1 flex-col gap-1', collapsed && 'items-center')}>
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => onNavigate(id)}
              aria-current={view === id ? 'page' : undefined}
              aria-label={collapsed ? label : undefined}
              title={collapsed ? label : undefined}
              className={cn(
                'relative flex h-11 items-center gap-3 rounded-xl px-3 text-left text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                view === id ? 'bg-sidebar-accent font-semibold text-sidebar-accent-foreground' : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground',
              )}
            >
              {view === id && <span aria-hidden className="absolute top-2.5 bottom-2.5 left-0 w-1 rounded-r-full bg-primary" />}
              <Icon className="size-5" />
              {!collapsed && <span className="flex-1">{label}</span>}
              {id === 'saved' && savedCount > 0 && (
                <span className={cn('rounded-full bg-primary text-xs text-primary-foreground', collapsed ? 'absolute top-1 right-1 size-2' : 'px-2')}>
                  {collapsed ? <span className="sr-only">{savedCount}</span> : savedCount}
                </span>
              )}
            </button>
          ))}
        </nav>

        {/* <ThemeButton className={cn('h-11', collapsed ? 'w-11 justify-center' : 'gap-3 px-3')} showLabel={!collapsed} /> */}
        <AccountButton compact={collapsed} className={cn('border-t pt-4', collapsed ? 'w-full items-center' : 'w-full')} />
      </aside>

      <header className="sticky top-0 z-20 flex items-center gap-3 border-b bg-background/90 px-4 py-2.5 backdrop-blur lg:hidden">
        <span lang="ja" aria-hidden className="font-jp grid size-8 place-items-center rounded-md bg-(--shu) text-base font-black text-white">言</span>
        <span className="flex-1 text-lg font-bold tracking-tight">IFS</span>
        <AccountButton compact />
      </header>

      <div className="mx-auto w-full max-w-[96rem] flex-1 px-4 pt-6 pb-8 sm:px-8 sm:pt-10">{children}</div>

      <footer className="border-t px-4 pt-5 pb-24 text-center text-sm font-semibold tracking-[0.25em] text-pink-600 uppercase dark:text-pink-200 dark:[text-shadow:0_0_12px_rgb(255_143_184/0.9),0_2px_6px_rgb(0_0_0/0.8)] lg:pb-5">
        Design by <span className="text-foreground dark:text-white">IFS</span>
      </footer>

      <nav aria-label="Chính" className="fixed inset-x-0 bottom-0 z-30 flex border-t bg-sidebar lg:hidden">
        {NAV.map(({ id, label, short, icon: Icon }) => (
          <button
            key={id}
            onClick={() => onNavigate(id)}
            aria-current={view === id ? 'page' : undefined}
            aria-label={label}
            className={cn(
              'relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
              view === id ? 'font-semibold text-primary' : 'text-muted-foreground',
            )}
          >
            {view === id && <span aria-hidden className="absolute inset-x-5 top-0 h-0.5 rounded-b-full bg-primary" />}
            <Icon className="size-5" />
            {short}
          </button>
        ))}
      </nav>
    </div>
  );
}

export function ThemeButton({ className, showLabel }: { className?: string; showLabel?: boolean }) {
  // Both icons render; CSS picks one, so there is no hydration mismatch with the stored theme.
  return (
    <button
      onClick={toggleTheme}
      aria-label="Đổi giao diện sáng/tối"
      className={cn('inline-flex items-center rounded-xl text-sm font-medium text-muted-foreground outline-none hover:bg-sidebar-accent/60 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50', className)}
    >
      <Sun className="size-5 dark:hidden" />
      <Moon className="hidden size-5 dark:block" />
      {showLabel && (
        <>
          <span className="dark:hidden">Chế độ tối</span>
          <span className="hidden dark:inline">Chế độ sáng</span>
        </>
      )}
    </button>
  );
}
