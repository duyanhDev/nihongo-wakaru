'use client';
import { useState } from 'react';
import { Combobox } from '@base-ui/react/combobox';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export type Option = { value: string; label: string; hint?: string };

/** Searchable single-select (replaces native <select>). `footer` is an action row under the list; call `close` to dismiss. */
export function Dropdown({ value, onChange, options, label, prefix, footer, className }: {
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  label: string;
  prefix?: React.ReactNode;
  footer?: (close: () => void) => React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value) ?? options[0] ?? null;
  return (
    <Combobox.Root
      items={options}
      value={current}
      onValueChange={(o: Option | null) => o && onChange(o.value)}
      itemToStringLabel={(o: Option) => o.label}
      isItemEqualToValue={(a: Option, b: Option) => a.value === b.value}
      open={open}
      onOpenChange={setOpen}
    >
      <Combobox.Trigger
        aria-label={label}
        className={cn('flex h-11 w-full min-w-56 items-center gap-2 rounded-xl border bg-card px-3 text-left text-sm font-medium outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 data-[popup-open]:ring-3 data-[popup-open]:ring-ring/50', className)}
      >
        {prefix}
        <span className="min-w-0 flex-1 truncate">{current?.label}</span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner sideOffset={6} align="start" className="z-50">
          <Combobox.Popup className="w-(--anchor-width) min-w-64 rounded-xl border bg-popover text-popover-foreground shadow-lg outline-none">
            <div className="border-b p-2">
              <Combobox.Input placeholder="Tìm…" aria-label={`Tìm ${label.toLowerCase()}`} className="h-9 w-full rounded-lg border bg-card px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50" />
            </div>
            <Combobox.Empty className="px-3 py-3 text-sm text-muted-foreground empty:hidden">Không tìm thấy.</Combobox.Empty>
            <Combobox.List className="max-h-64 overflow-y-auto p-1">
              {(o: Option) => (
                <Combobox.Item key={o.value} value={o} className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm outline-none data-[highlighted]:bg-muted">
                  <span className="min-w-0 flex-1 truncate">{o.label}</span>
                  {o.hint && <span className="text-xs text-muted-foreground">{o.hint}</span>}
                  <Combobox.ItemIndicator><Check className="size-4 text-primary" aria-hidden /></Combobox.ItemIndicator>
                </Combobox.Item>
              )}
            </Combobox.List>
            {footer && <div className="border-t p-1">{footer(() => setOpen(false))}</div>}
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
