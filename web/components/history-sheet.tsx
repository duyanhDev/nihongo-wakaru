'use client';
import { Dialog } from '@base-ui/react/dialog';
import { History, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { timeAgo, type HistoryEntry } from '@/lib/vocab-history';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entries: HistoryEntry[];
  onSelect: (e: HistoryEntry) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}

export function HistorySheet({ open, onOpenChange, entries, onSelect, onRemove, onClear }: Props) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/40" />
        {/* Bottom sheet on mobile, right drawer from sm up. Dialog gives focus trap + Esc. */}
        <Dialog.Popup className="fixed inset-x-0 bottom-0 z-50 flex max-h-[80vh] flex-col rounded-t-2xl bg-background shadow-xl outline-none sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-96 sm:rounded-none">
          <div className="flex items-center justify-between border-b p-4">
            <Dialog.Title className="font-semibold">Lịch sử phân tích</Dialog.Title>
            <div className="flex items-center gap-1">
              {entries.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Xoá tất cả lịch sử"
                  onClick={() => confirm('Xoá toàn bộ lịch sử?') && onClear()}
                >
                  Xoá tất cả
                </Button>
              )}
              <Dialog.Close aria-label="Đóng" className="rounded-md p-1.5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50">
                <X className="size-4" />
              </Dialog.Close>
            </div>
          </div>
          {entries.length === 0 ? (
            <div className="flex flex-col items-center gap-2 p-10 text-sm text-muted-foreground">
              <History className="size-8" />
              Chưa có câu nào được phân tích
            </div>
          ) : (
            <ul className="space-y-2 overflow-y-auto p-3">
              {entries.map((e) => (
                <li key={e.id} className="group relative rounded-lg border hover:bg-muted/50">
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(e);
                      onOpenChange(false);
                    }}
                    className="block w-full rounded-lg p-3 pr-11 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <span className="line-clamp-2 text-sm font-medium">{e.sentence}</span>
                    <span className="text-xs text-muted-foreground">{timeAgo(e.createdAt)}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Xoá "${e.sentence}" khỏi lịch sử`}
                    onClick={() => onRemove(e.id)}
                    className="absolute right-2 top-2 rounded-md p-1.5 text-muted-foreground outline-none hover:bg-muted hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/50 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
