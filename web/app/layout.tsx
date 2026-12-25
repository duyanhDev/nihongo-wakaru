import type { Metadata } from "next";
import { Be_Vietnam_Pro, Zen_Maru_Gothic } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const ui = Be_Vietnam_Pro({
  variable: "--font-ui",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

// Japanese glyphs are served in unicode-range chunks by Google, so no subset to preload.
const jp = Zen_Maru_Gothic({
  variable: "--font-jp-face",
  weight: ["500", "700", "900"],
  preload: false,
});

export const metadata: Metadata = {
  title: "IFS · Học tiếng Nhật",
  description: "Nhập một câu tiếng Nhật, xem từng từ, cách đọc, nghĩa và ngữ pháp.",
};

// Runs before paint so a dark-mode user never sees a light flash.
const themeInit = `try{var t=localStorage.getItem('theme');if(t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" suppressHydrationWarning className={`${ui.variable} ${jp.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
