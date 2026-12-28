'use client';
import { AccountButton } from '@/components/account-button';

// Fixed numbers (no Math.random) so server and client render the same petals.
const PETALS = Array.from({ length: 28 }, (_, i) => ({
  '--x': `${(i * 37) % 100}%`,
  '--size': `${12 + ((i * 7) % 13)}px`,
  '--dur': `${9 + ((i * 5) % 9)}s`,
  '--delay': `${-((i * 11) % 17)}s`, // negative: the petals are already mid-air on load
  '--drift': `${((i % 2 ? 1 : -1) * (40 + ((i * 13) % 120)))}px`,
  '--spin': `${360 + ((i * 53) % 360)}deg`,
}));

export function LoginScreen() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0d1226] bg-[url('/login-bg.png')] bg-cover bg-center p-6">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {PETALS.map((s, i) => (
          <span key={i} className="petal" style={s as React.CSSProperties} />
        ))}
      </div>
      <div className="relative flex max-w-md flex-col items-center gap-4 text-center text-white [text-shadow:0_2px_12px_rgb(0_0_0/0.7)]">
        <h1 className="text-3xl font-bold sm:text-4xl">Học từng từ một,<br />mai mốt đi Nhật khỏi chỉ tay gọi món</h1>
        <p className="text-white/80">Đăng nhập để phân tích câu, lưu từ vựng và ôn tập mỗi ngày. Tiến bộ của bạn được giữ lại trên mọi thiết bị.</p>
        <AccountButton />
      </div>
      <footer className="absolute inset-x-0 bottom-4 text-center text-sm font-semibold tracking-[0.25em] text-pink-200 uppercase [text-shadow:0_0_12px_rgb(255_143_184/0.9),0_2px_6px_rgb(0_0_0/0.8)]">Design by <span className="text-white">IFS</span></footer>
    </main>
  );
}
