'use client';
import { Dialog } from '@base-ui/react/dialog';
import { Library, X } from 'lucide-react';
import { Pager } from '@/components/pager';
import { timeAgo, useCatalog, type CatalogEntry } from '@/lib/catalog';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  catalog: ReturnType<typeof useCatalog>;
  onSelect: (e: CatalogEntry) => void;
}

export function CatalogSheet({ open, onOpenChange, catalog, onSelect }: Props) {
  const { entries, page, pageCount, changing, setPage } = catalog;

  console.log(entries);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/40" />
        {/* Bottom sheet on mobile, right drawer from sm up. Dialog gives focus trap + Esc. */}
        <Dialog.Popup className="fixed inset-x-0 bottom-0 z-50 flex max-h-[80vh] flex-col rounded-t-2xl bg-background shadow-xl outline-none sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-96 sm:rounded-none">
          <div className="flex items-center justify-between border-b p-4">
            <Dialog.Title className="font-semibold">Danh mục từ vựng</Dialog.Title>
            <Dialog.Close aria-label="Đóng" className="rounded-md p-1.5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50">
              <X className="size-4" />
            </Dialog.Close>
          </div>
          {entries.length === 0 ? (
            <div className="flex flex-col items-center gap-2 p-10 text-sm text-muted-foreground">
              <Library className="size-8" />
              Chưa có câu nào được phân tích
            </div>
          ) : (
            <div className="space-y-3 overflow-y-auto p-3">
              <ul className="space-y-2">
                {entries.map((e) => (
                  <li key={e.id} className="rounded-lg border hover:bg-muted/50">
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(e);
                        onOpenChange(false);
                      }}
                      className="block w-full rounded-lg p-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <span className="line-clamp-2 text-sm font-medium">{e.sentence}</span>
                      <span className="line-clamp-2  text-amber-400 text-sm font-medium">{e.romaji}</span>
                      <span className="line-clamp-2 text-sm font-medium text-green-500">{e.translation}</span>
                      <span className="text-xs text-muted-foreground">{timeAgo(new Date(e.createdAt).getTime())}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <Pager page={page} count={pageCount} onPage={setPage} disabled={changing} />
            </div>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
