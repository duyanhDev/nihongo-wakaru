'use client';
import { LogIn } from 'lucide-react';
import { AccountButton } from '@/components/account-button';

export function SignInPrompt({ what }: { what: string }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed p-12 text-center">
      <LogIn className="size-8 text-muted-foreground" aria-hidden />
      <p className="font-medium">Đăng nhập để xem {what}</p>
      <p className="text-sm text-muted-foreground">Dữ liệu được lưu theo tài khoản Google, dùng được trên mọi thiết bị.</p>
      <AccountButton />
    </div>
  );
}
